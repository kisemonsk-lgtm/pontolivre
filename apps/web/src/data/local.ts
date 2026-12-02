import { openDB, type IDBPDatabase } from 'idb';
import type {
  AuditEntry,
  CompanySettings,
  Employee,
  HrRole,
  HrUser,
  Holiday,
  KioskDevice,
  Punch,
  PublicEmployee,
  Schedule,
  TimeRequest,
} from '@pontolivre/shared';
import { isScheduledWorkday, parseHHMM, toDateKey } from '@pontolivre/shared';
import { DEFAULT_SCHEDULES, DEFAULT_SETTINGS } from './types';
import type {
  DataAdapter,
  EmployeeInput,
  FaceTemplate,
  PunchInput,
  PunchUpdate,
  Receipt,
  RequestDecision,
  SealRecord,
  SetupInput,
} from './types';
import { randomId, sleep } from '../lib/utils';

const DB_NAME = 'pontolivre';
const DB_VERSION = 1;
const SESSION_KEY = 'pontolivre:local-session';

let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(database) {
        for (const store of [
          'employees',
          'punches',
          'requests',
          'schedules',
          'holidays',
          'audit',
          'devices',
          'users',
          'receipts',
          'seals',
          'faces',
        ]) {
          if (!database.objectStoreNames.contains(store)) {
            database.createObjectStore(store, { keyPath: 'id' });
          }
        }
        if (!database.objectStoreNames.contains('meta')) {
          database.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export class LocalAdapter implements DataAdapter {
  readonly mode = 'local' as const;
  private listeners = new Set<() => void>();

  private async ensureSeeded(): Promise<void> {
    const database = await db();
    const count = await database.count('employees');
    if (count > 0) return;
    const now = Date.now();
    const passwordHash = await sha256Hex('pontolivre:demo1234');
    const schedules: Schedule[] = DEFAULT_SCHEDULES.map((schedule, index) => ({
      ...schedule,
      id: `s${index + 1}`,
      createdAt: now,
      updatedAt: now,
    }));
    const tx = database.transaction(
      ['schedules', 'employees', 'users', 'holidays', 'meta'],
      'readwrite',
    );
    for (const schedule of schedules) await tx.objectStore('schedules').put(schedule);
    await tx.objectStore('meta').put({ key: 'settings', value: { ...DEFAULT_SETTINGS } });
    await tx.objectStore('users').put({
      id: 'u-admin',
      name: 'Ana Ribeiro',
      email: 'rh@pontolivre.demo',
      role: 'admin',
      active: true,
      createdAt: now,
      passwordHash,
      salt: 'pontolivre',
    });
    await tx.objectStore('users').put({
      id: 'u-assist',
      name: 'Bruno Salles',
      email: 'assistente@pontolivre.demo',
      role: 'assistant',
      active: true,
      createdAt: now,
      passwordHash,
      salt: 'pontolivre',
    });

    const people: Array<[string, string, string, string, string, string]> = [
      ['e1', 'Joana Prado', 'Matheus Almeida', 'Operações', 'Analista de logística', 's1'],
      ['e2', 'Carlos Menezes', 'Rafael Duarte', 'Comercial', 'Consultor de vendas', 's2'],
      ['e3', 'Beatriz Nogueira', 'Lucas Ferreira', 'Financeiro', 'Analista financeiro', 's1'],
      ['e4', 'Diego Ramos', 'Camila Souza', 'Operações', 'Supervisor de turno', 's4'],
      ['e5', 'Elisa Tavares', 'Rodrigo Lima', 'Tecnologia', 'Desenvolvedora', 's5'],
      ['e6', 'Fábio Correia', 'Vanessa Melo', 'Atendimento', 'Atendente', 's3'],
      ['e7', 'Gabriela Pinto', 'Henrique Barros', 'Atendimento', 'Atendente', 's3'],
      ['e8', 'Helena Castro', 'Otávio Nunes', 'Administrativo', 'Assistente administrativo', 's1'],
    ];
    for (const [index, [id, name, , department, position, scheduleId]] of people.entries()) {
      await tx.objectStore('employees').put({
        id,
        name,
        registration: `PL-${String(1001 + index)}`,
        email: `${name.split(' ')[0]?.toLowerCase()}@pontolivre.demo`,
        department,
        position,
        admissionDate: '2023-04-03',
        status: 'active',
        scheduleId,
        consent: { grantedAt: now, version: '1.0' },
        createdAt: now,
        updatedAt: now,
      });
    }

    const year = new Date().getFullYear();
    for (const [date, holidayName] of [
      [`${year}-01-01`, 'Confraternização Universal'],
      [`${year}-04-21`, 'Tiradentes'],
      [`${year}-05-01`, 'Dia do Trabalho'],
      [`${year}-09-07`, 'Independência'],
      [`${year}-12-25`, 'Natal'],
    ] as Array<[string, string]>) {
      await tx.objectStore('holidays').put({
        id: randomId(10),
        date,
        name: holidayName,
        scope: 'national',
        createdAt: now,
      });
    }
    await tx.done;

    // Batidas e solicitações de exemplo
    await this.seedPunches(schedules);
  }

  private async seedPunches(schedules: Schedule[]): Promise<void> {
    const database = await db();
    const employees = (await database.getAll('employees')) as Employee[];
    const holidays = (await database.getAll('holidays')) as Holiday[];
    const holidayDates = new Set(holidays.map((holiday) => holiday.date));
    const scheduleById = new Map(schedules.map((schedule) => [schedule.id, schedule]));
    const now = new Date();
    const todayKey = toDateKey(now);
    const punches: Punch[] = [];

    const add = (employee: Employee, at: Date, method: Punch['method'] = 'name') => {
      const timestamp = at.getTime();
      if (timestamp > Date.now()) return;
      punches.push({
        id: randomId(20),
        employeeId: employee.id,
        at: timestamp,
        method,
        origin: 'employee',
        status: 'valid',
        hash: '',
        prevHash: '',
        createdAt: timestamp,
      });
    };

    // Histórico: mês anterior e dias já encerrados do mês atual, respeitando jornada e feriados.
    const cursor = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    while (toDateKey(cursor) < todayKey) {
      const key = toDateKey(cursor);
      if (!holidayDates.has(key)) {
        for (const employee of employees) {
          const schedule = scheduleById.get(employee.scheduleId);
          if (!schedule || !isScheduledWorkday(schedule, key)) continue;
          const variant = (employee.id.charCodeAt(1) + cursor.getDate()) % 7;
          for (const [segmentIndex, segment] of schedule.segments.entries()) {
            const startMinutes = parseHHMM(segment.start);
            let endMinutes = parseHHMM(segment.end);
            if (endMinutes <= startMinutes) endMinutes += 24 * 60;
            const entry = new Date(cursor);
            entry.setHours(0, startMinutes + (segmentIndex === 0 ? 1 + (variant % 4) : 0), 0, 0);
            const exit = new Date(cursor);
            exit.setHours(0, endMinutes + (segmentIndex === 0 ? 2 + (variant % 6) : 0), 0, 0);
            add(employee, entry, variant % 3 === 0 ? 'face' : 'name');
            add(employee, exit, variant % 3 === 0 ? 'face' : 'name');
          }
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    // Hoje: algumas pessoas já com batidas recentes para a tela ao vivo e o painel.
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const punchedToday = new Set<string>();
    for (const [index, employee] of employees.slice(0, 4).entries()) {
      const schedule = scheduleById.get(employee.scheduleId);
      const method: Punch['method'] = index % 2 === 0 ? 'face' : 'name';
      const scheduled = schedule && isScheduledWorkday(schedule, todayKey);
      const first = schedule?.segments[0];
      if (scheduled && first) {
        const startMinutes = parseHHMM(first.start);
        let endMinutes = parseHHMM(first.end);
        if (endMinutes <= startMinutes) endMinutes += 24 * 60;
        if (nowMinutes > startMinutes + 10) {
          const entry = new Date(now);
          entry.setHours(0, startMinutes + 2 + index, 0, 0);
          add(employee, entry, method);
          punchedToday.add(employee.id);
          if (nowMinutes > startMinutes + 40) {
            const exit = new Date(now);
            exit.setHours(0, Math.min(endMinutes, nowMinutes) - 3 - index, 0, 0);
            if (exit.getTime() > entry.getTime() + 10 * 60_000) add(employee, exit, method);
          }
        }
      }
      if (!punchedToday.has(employee.id)) {
        const entryMinutes = Math.max(1, nowMinutes - 28 - index * 4);
        const entry = new Date(now);
        entry.setHours(0, entryMinutes, 0, 0);
        add(employee, entry, method);
        punchedToday.add(employee.id);
      }
    }

    const tx = database.transaction(['punches', 'requests'], 'readwrite');
    for (const punch of punches) await tx.objectStore('punches').put(punch);
    await tx.objectStore('requests').put({
      id: randomId(14),
      employeeId: 'e2',
      kind: 'forgot',
      date: isoDay(new Date(now.getTime() - 86400000)),
      reason: 'Esqueci de registrar a saída no fim do expediente. Posso ajustar?',
      status: 'pending',
      createdAt: now.getTime() - 3600_000,
    });
    await tx.objectStore('requests').put({
      id: randomId(14),
      employeeId: 'e5',
      kind: 'certificate',
      date: isoDay(new Date(now.getTime() - 3 * 86400000)),
      reason: 'Consulta médica no período da manhã, atestado anexado ao RH.',
      attachmentName: 'atestado.pdf',
      status: 'pending',
      createdAt: now.getTime() - 7200_000,
    });
    await tx.done;
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  private async currentRecord(): Promise<
    (HrUser & { id: string; passwordHash: string; salt: string }) | null
  > {
    let uid: string;
    try {
      uid = localStorage.getItem(SESSION_KEY) ?? '';
    } catch {
      return null;
    }
    if (!uid) return null;
    const database = await db();
    const record = (await database.get('users', uid)) as
      (HrUser & { id: string; passwordHash: string; salt: string }) | undefined;
    if (!record || !record.active) return null;
    return record;
  }

  private async requireUser(): Promise<HrUser> {
    const record = await this.currentRecord();
    if (!record) throw new Error('Acesso restrito. Entre com sua conta do RH.');
    return {
      uid: record.id,
      email: record.email,
      name: record.name,
      role: record.role,
      active: true,
      createdAt: record.createdAt,
    };
  }

  private async log(
    action: string,
    entity: string,
    entityId: string,
    justification: string,
    before?: unknown,
    after?: unknown,
  ): Promise<void> {
    const user = await this.requireUser();
    const entry: AuditEntry = {
      id: randomId(16),
      at: Date.now(),
      actorUid: user.uid,
      actorEmail: user.email,
      action,
      entity,
      entityId,
      justification,
      before,
      after,
    };
    const database = await db();
    await database.put('audit', entry);
  }

  auth = {
    onAuthChange: (callback: (user: HrUser | null) => void) => {
      const fire = async () => callback(await this.auth.getCurrentUser());
      void fire();
      const listener = () => void fire();
      window.addEventListener('pontolivre:auth', listener);
      return () => window.removeEventListener('pontolivre:auth', listener);
    },
    getCurrentUser: async (): Promise<HrUser | null> => {
      const record = await this.currentRecord();
      if (!record) return null;
      return {
        uid: record.id,
        email: record.email,
        name: record.name,
        role: record.role,
        active: record.active,
        createdAt: record.createdAt,
      };
    },
    signIn: async (email: string, password: string): Promise<HrUser> => {
      await sleep(320);
      const database = await db();
      const users = (await database.getAll('users')) as Array<
        HrUser & { id: string; passwordHash: string; salt: string }
      >;
      const found = users.find((user) => user.email.toLowerCase() === email.trim().toLowerCase());
      if (!found || !found.active) throw new Error('E-mail ou senha incorretos.');
      const hash = await sha256Hex(`${found.salt}:${password}`);
      if (hash !== found.passwordHash) throw new Error('E-mail ou senha incorretos.');
      localStorage.setItem(SESSION_KEY, found.id);
      window.dispatchEvent(new Event('pontolivre:auth'));
      return {
        uid: found.id,
        email: found.email,
        name: found.name,
        role: found.role,
        active: true,
        createdAt: found.createdAt,
      };
    },
    signOut: async (): Promise<void> => {
      localStorage.removeItem(SESSION_KEY);
      window.dispatchEvent(new Event('pontolivre:auth'));
    },
    setupNeeded: async (): Promise<boolean> => {
      const database = await db();
      return (await database.count('users')) === 0;
    },
    setupAdmin: async (input: SetupInput): Promise<void> => {
      const database = await db();
      if ((await database.count('users')) > 0) throw new Error('Configuração já concluída.');
      const now = Date.now();
      const record = {
        id: randomId(12),
        name: input.name,
        email: input.email.toLowerCase(),
        role: 'admin' as HrRole,
        active: true,
        createdAt: now,
        salt: randomId(8),
        passwordHash: '',
      };
      record.passwordHash = await sha256Hex(`${record.salt}:${input.password}`);
      await database.put('users', record);
      localStorage.setItem(SESSION_KEY, record.id);
      window.dispatchEvent(new Event('pontolivre:auth'));
    },
  };

  private toPublic(employee: Employee): PublicEmployee {
    return {
      id: employee.id,
      name: employee.name,
      registration: employee.registration,
      photo: employee.photo,
      status: employee.status,
      scheduleId: employee.scheduleId,
    };
  }

  publicEmployees = {
    list: async (): Promise<PublicEmployee[]> => {
      const database = await db();
      const employees = (await database.getAll('employees')) as Employee[];
      return employees
        .filter((employee) => employee.status !== 'inactive')
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map((employee) => this.toPublic(employee));
    },
    subscribe: (callback: (employees: PublicEmployee[]) => void): (() => void) => {
      let last = '';
      const tick = async () => {
        const list = await this.publicEmployees.list();
        const serialized = JSON.stringify(list);
        if (serialized !== last) {
          last = serialized;
          callback(list);
        }
      };
      void tick();
      const interval = window.setInterval(tick, 2500);
      const listener = () => void tick();
      this.listeners.add(listener);
      return () => {
        window.clearInterval(interval);
        this.listeners.delete(listener);
      };
    },
  };

  employees = {
    list: async (): Promise<Employee[]> => {
      const database = await db();
      const employees = (await database.getAll('employees')) as Employee[];
      return employees.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    },
    get: async (id: string): Promise<Employee | null> => {
      const database = await db();
      return ((await database.get('employees', id)) as Employee | undefined) ?? null;
    },
    create: async (input: EmployeeInput): Promise<Employee> => {
      await this.requireUser();
      const database = await db();
      const now = Date.now();
      const employee: Employee = {
        id: randomId(12),
        name: input.name,
        registration: input.registration,
        email: input.email,
        phone: input.phone,
        cpf: input.cpf,
        department: input.department,
        position: input.position,
        admissionDate: input.admissionDate,
        status: input.status,
        scheduleId: input.scheduleId,
        pinEnabled: input.pinEnabled,
        notes: input.notes,
        photo: input.photo,
        consent: input.consentGranted ? { grantedAt: now, version: '1.0' } : undefined,
        createdAt: now,
        updatedAt: now,
      };
      await database.put('employees', employee);
      await this.log(
        'employee.create',
        'employees',
        employee.id,
        'Cadastro de funcionário',
        undefined,
        employee,
      );
      this.emit();
      return employee;
    },
    update: async (id: string, input: Partial<EmployeeInput>): Promise<void> => {
      const database = await db();
      const before = (await database.get('employees', id)) as Employee | undefined;
      if (!before) throw new Error('Funcionário não encontrado.');
      const { consentGranted, ...rest } = input;
      const after: Employee = {
        ...before,
        ...rest,
        updatedAt: Date.now(),
        ...(consentGranted === undefined
          ? {}
          : {
              consent: consentGranted
                ? before.consent?.grantedAt
                  ? before.consent
                  : { grantedAt: Date.now(), version: '1.0' }
                : {
                    grantedAt: before.consent?.grantedAt ?? null,
                    version: '1.0',
                    revokedAt: Date.now(),
                  },
            }),
      };
      await database.put('employees', after);
      await this.log('employee.update', 'employees', id, 'Alteração cadastral', before, after);
      this.emit();
    },
    setConsent: async (id: string, granted: boolean): Promise<void> => {
      await this.employees.update(id, { consentGranted: granted });
    },
    removeFace: async (id: string): Promise<void> => {
      const database = await db();
      await database.delete('faces', id);
      await this.employees.update(id, { consentGranted: false });
    },
  };

  punches = {
    create: async (input: PunchInput): Promise<Punch> => {
      const database = await db();
      const employee = (await database.get('employees', input.employeeId)) as Employee | undefined;
      if (!employee) throw new Error('Funcionário não encontrado.');
      if (employee.status === 'inactive')
        throw new Error('Funcionário inativo não pode bater ponto.');
      const all = (await database.getAll('punches')) as Punch[];
      const own = all
        .filter((punch) => punch.employeeId === input.employeeId && punch.status !== 'cancelled')
        .sort((a, b) => a.at - b.at);
      const settingsRecord = (await database.get('meta', 'settings')) as
        { key: string; value: CompanySettings } | undefined;
      const minInterval = settingsRecord?.value.minIntervalSeconds ?? 60;
      const last = own[own.length - 1];
      const at = input.localNow ?? Date.now();
      if (last && at - last.at < minInterval * 1000) {
        throw new Error('Aguarde alguns segundos antes de registrar outra batida.');
      }
      const prevHash = last?.hash ?? '0'.repeat(64);
      const hash = await sha256Hex(`${input.employeeId}|${at}|${prevHash}|${randomId(8)}`);
      const punch: Punch = {
        id: randomId(20),
        employeeId: input.employeeId,
        at,
        method: input.method,
        origin: input.method === 'offline' ? 'offline' : input.deviceId ? 'kiosk' : 'employee',
        status: input.method === 'offline' ? 'pending_review' : 'valid',
        hash,
        prevHash,
        deviceId: input.deviceId,
        createdAt: at,
      };
      const receipt: Receipt = {
        id: punch.id,
        employeeId: employee.id,
        employeeName: employee.name,
        at,
        method: input.method,
        status: punch.status,
      };
      const tx = database.transaction(['punches', 'receipts'], 'readwrite');
      await tx.objectStore('punches').put(punch);
      await tx.objectStore('receipts').put(receipt);
      await tx.done;
      this.emit();
      return punch;
    },
    listByEmployee: async (
      employeeId: string,
      startMs: number,
      endMs: number,
    ): Promise<Punch[]> => {
      const database = await db();
      const punches = (await database.getAll('punches')) as Punch[];
      return punches
        .filter(
          (punch) => punch.employeeId === employeeId && punch.at >= startMs && punch.at <= endMs,
        )
        .sort((a, b) => a.at - b.at);
    },
    listByRange: async (startMs: number, endMs: number): Promise<Punch[]> => {
      const database = await db();
      const punches = (await database.getAll('punches')) as Punch[];
      return punches
        .filter((punch) => punch.at >= startMs && punch.at <= endMs)
        .sort((a, b) => a.at - b.at);
    },
    subscribeToday: (callback: (punches: Punch[]) => void): (() => void) => {
      let last = '';
      const tick = async () => {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        const list = await this.punches.listByRange(start.getTime(), end.getTime());
        const serialized = JSON.stringify(list);
        if (serialized !== last) {
          last = serialized;
          callback(list);
        }
      };
      void tick();
      const interval = window.setInterval(tick, 2500);
      const listener = () => void tick();
      this.listeners.add(listener);
      return () => {
        window.clearInterval(interval);
        this.listeners.delete(listener);
      };
    },
    adjust: async (punchId: string, update: PunchUpdate): Promise<void> => {
      const database = await db();
      const before = (await database.get('punches', punchId)) as Punch | undefined;
      if (!before) throw new Error('Batida não encontrada.');
      if (!update.justification || update.justification.trim().length < 10) {
        throw new Error('Justificativa obrigatória.');
      }
      const date = new Date(before.at);
      const [hours, minutes] = update.newTime.split(':').map(Number);
      date.setHours(hours ?? 0, minutes ?? 0, 0, 0);
      const after: Punch = { ...before, at: date.getTime(), justification: update.justification };
      await database.put('punches', after);
      await this.log('punch.adjust', 'punches', punchId, update.justification, before, after);
      this.emit();
    },
    cancel: async (punchId: string, justification: string): Promise<void> => {
      const database = await db();
      const before = (await database.get('punches', punchId)) as Punch | undefined;
      if (!before) throw new Error('Batida não encontrada.');
      if (!justification || justification.trim().length < 10) {
        throw new Error('Justificativa obrigatória.');
      }
      const after: Punch = { ...before, status: 'cancelled', justification };
      await database.put('punches', after);
      await this.log('punch.cancel', 'punches', punchId, justification, before, after);
      this.emit();
    },
  };

  schedules = {
    list: async (): Promise<Schedule[]> => {
      const database = await db();
      const schedules = (await database.getAll('schedules')) as Schedule[];
      return schedules.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    },
    create: async (input: Omit<Schedule, 'id' | 'createdAt' | 'updatedAt'>): Promise<Schedule> => {
      const database = await db();
      const now = Date.now();
      const schedule: Schedule = { ...input, id: randomId(10), createdAt: now, updatedAt: now };
      await database.put('schedules', schedule);
      await this.log(
        'schedule.create',
        'schedules',
        schedule.id,
        'Criação de jornada',
        undefined,
        schedule,
      );
      return schedule;
    },
    update: async (id: string, input: Partial<Schedule>): Promise<void> => {
      const database = await db();
      const before = (await database.get('schedules', id)) as Schedule | undefined;
      if (!before) throw new Error('Jornada não encontrada.');
      const after = { ...before, ...input, updatedAt: Date.now() };
      await database.put('schedules', after);
      await this.log('schedule.update', 'schedules', id, 'Alteração de jornada', before, after);
    },
  };

  holidays = {
    list: async (): Promise<Holiday[]> => {
      const database = await db();
      const holidays = (await database.getAll('holidays')) as Holiday[];
      return holidays.sort((a, b) => a.date.localeCompare(b.date));
    },
    create: async (input: Omit<Holiday, 'id' | 'createdAt'>): Promise<Holiday> => {
      const database = await db();
      const holiday: Holiday = { ...input, id: randomId(10), createdAt: Date.now() };
      await database.put('holidays', holiday);
      await this.log(
        'holiday.create',
        'holidays',
        holiday.id,
        'Cadastro de feriado',
        undefined,
        holiday,
      );
      return holiday;
    },
    remove: async (id: string): Promise<void> => {
      const database = await db();
      const before = (await database.get('holidays', id)) as Holiday | undefined;
      await database.delete('holidays', id);
      await this.log('holiday.remove', 'holidays', id, 'Remoção de feriado', before, undefined);
    },
  };

  requests = {
    list: async (): Promise<TimeRequest[]> => {
      const database = await db();
      const requests = (await database.getAll('requests')) as TimeRequest[];
      return requests.sort((a, b) => b.createdAt - a.createdAt);
    },
    listByEmployee: async (employeeId: string): Promise<TimeRequest[]> => {
      const all = await this.requests.list();
      return all.filter((request) => request.employeeId === employeeId);
    },
    get: async (id: string): Promise<TimeRequest | null> => {
      const database = await db();
      return ((await database.get('requests', id)) as TimeRequest | undefined) ?? null;
    },
    create: async (
      input: Omit<TimeRequest, 'id' | 'status' | 'createdAt' | 'decidedAt' | 'decidedBy'>,
    ): Promise<TimeRequest> => {
      const database = await db();
      const request: TimeRequest = {
        ...input,
        id: randomId(14),
        status: 'pending',
        createdAt: Date.now(),
      };
      await database.put('requests', request);
      this.emit();
      return request;
    },
    decide: async (id: string, decision: RequestDecision): Promise<void> => {
      const database = await db();
      const before = (await database.get('requests', id)) as TimeRequest | undefined;
      if (!before) throw new Error('Solicitação não encontrada.');
      const user = await this.requireUser();
      const after: TimeRequest = {
        ...before,
        status: decision.status,
        decidedAt: Date.now(),
        decidedBy: user.uid,
        decisionNote: decision.note,
      };
      await database.put('requests', after);
      await this.log(
        `request.${decision.status}`,
        'requests',
        id,
        decision.note || 'Decisão de solicitação',
        before,
        after,
      );
      this.emit();
    },
  };

  audit = {
    list: async (limit = 200): Promise<AuditEntry[]> => {
      const database = await db();
      const entries = (await database.getAll('audit')) as AuditEntry[];
      return entries.sort((a, b) => b.at - a.at).slice(0, limit);
    },
  };

  devices = {
    list: async (): Promise<KioskDevice[]> => {
      const database = await db();
      const devices = (await database.getAll('devices')) as KioskDevice[];
      return devices.sort((a, b) => b.createdAt - a.createdAt);
    },
    create: async (input: { name: string; location: string }): Promise<KioskDevice> => {
      const database = await db();
      const device: KioskDevice = {
        id: randomId(12),
        name: input.name,
        location: input.location,
        pairingCode: String(Math.floor(100000 + Math.random() * 900000)),
        authorized: true,
        createdAt: Date.now(),
        lastSeenAt: Date.now(),
      };
      await database.put('devices', device);
      await this.log(
        'device.create',
        'devices',
        device.id,
        'Cadastro de quiosque',
        undefined,
        device,
      );
      return device;
    },
    setAuthorized: async (id: string, authorized: boolean): Promise<void> => {
      const database = await db();
      const before = (await database.get('devices', id)) as KioskDevice | undefined;
      if (!before) throw new Error('Dispositivo não encontrado.');
      const after: KioskDevice = {
        ...before,
        authorized,
        revokedAt: authorized ? null : Date.now(),
      };
      await database.put('devices', after);
      await this.log(
        authorized ? 'device.authorize' : 'device.revoke',
        'devices',
        id,
        authorized ? 'Autorização de quiosque' : 'Revogação de quiosque',
        before,
        after,
      );
    },
  };

  settings = {
    get: async (): Promise<CompanySettings> => {
      const database = await db();
      const record = (await database.get('meta', 'settings')) as
        { key: string; value: CompanySettings } | undefined;
      return { ...DEFAULT_SETTINGS, ...(record?.value ?? {}) };
    },
    update: async (input: Partial<CompanySettings>): Promise<void> => {
      const database = await db();
      const before = await this.settings.get();
      const after = { ...before, ...input };
      await database.put('meta', { key: 'settings', value: after });
      await this.log(
        'settings.update',
        'settings',
        'main',
        'Alteração de configurações',
        before,
        after,
      );
    },
  };

  seals = {
    list: async (): Promise<SealRecord[]> => {
      const database = await db();
      return (await database.getAll('seals')) as SealRecord[];
    },
    create: async (month: string, hash: string, count: number): Promise<void> => {
      const user = await this.requireUser();
      const database = await db();
      const seal: SealRecord = {
        id: randomId(12),
        month,
        hash,
        count,
        createdAt: Date.now(),
        createdBy: user.uid,
      };
      await database.put('seals', seal);
      await this.log('month.seal', 'seals', seal.id, `Fechamento do mês ${month}`, undefined, seal);
    },
  };

  users = {
    list: async (): Promise<HrUser[]> => {
      const database = await db();
      const users = (await database.getAll('users')) as Array<HrUser & { id: string }>;
      return users.map((user) => ({
        uid: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        active: user.active,
        createdAt: user.createdAt,
      }));
    },
    create: async (input: {
      name: string;
      email: string;
      password: string;
      role: HrRole;
    }): Promise<void> => {
      const user = await this.requireUser();
      if (user.role !== 'admin') throw new Error('Apenas administradores podem criar usuários.');
      const database = await db();
      const salt = randomId(8);
      const record = {
        id: randomId(12),
        name: input.name,
        email: input.email.toLowerCase(),
        role: input.role,
        active: true,
        createdAt: Date.now(),
        salt,
        passwordHash: await sha256Hex(`${salt}:${input.password}`),
      };
      await database.put('users', record);
      await this.log('user.create', 'users', record.id, 'Criação de usuário do RH', undefined, {
        email: record.email,
        role: record.role,
      });
    },
    updateRole: async (uid: string, role: HrRole): Promise<void> => {
      const user = await this.requireUser();
      if (user.role !== 'admin') throw new Error('Apenas administradores podem alterar papéis.');
      const database = await db();
      const before = (await database.get('users', uid)) as (HrUser & { id: string }) | undefined;
      if (!before) throw new Error('Usuário não encontrado.');
      await database.put('users', { ...before, role });
      await this.log('user.role', 'users', uid, 'Alteração de papel', before, { ...before, role });
    },
    deactivate: async (uid: string): Promise<void> => {
      const user = await this.requireUser();
      if (user.role !== 'admin')
        throw new Error('Apenas administradores podem desativar usuários.');
      if (user.uid === uid) throw new Error('Você não pode desativar a própria conta.');
      const database = await db();
      const before = (await database.get('users', uid)) as (HrUser & { id: string }) | undefined;
      if (!before) throw new Error('Usuário não encontrado.');
      await database.put('users', { ...before, active: false });
      await this.log('user.deactivate', 'users', uid, 'Desativação de usuário', before, {
        ...before,
        active: false,
      });
    },
  };

  receipts = {
    get: async (id: string): Promise<Receipt | null> => {
      const database = await db();
      return ((await database.get('receipts', id)) as Receipt | undefined) ?? null;
    },
  };

  faces = {
    save: async (employeeId: string, template: FaceTemplate): Promise<void> => {
      const database = await db();
      await database.put('faces', { id: employeeId, ...template });
      await this.log('face.enroll', 'faces', employeeId, 'Cadastro biométrico com consentimento');
    },
    get: async (employeeId: string): Promise<FaceTemplate | null> => {
      const database = await db();
      const record = (await database.get('faces', employeeId)) as
        (FaceTemplate & { id: string }) | undefined;
      return record ?? null;
    },
    list: async (): Promise<Array<FaceTemplate & { employeeId: string }>> => {
      const database = await db();
      const records = (await database.getAll('faces')) as Array<FaceTemplate & { id: string }>;
      return records.map((record) => ({ ...record, employeeId: record.id }));
    },
    remove: async (employeeId: string): Promise<void> => {
      const database = await db();
      await database.delete('faces', employeeId);
      await this.log('face.delete', 'faces', employeeId, 'Exclusão de biometria');
    },
    getKey: async (): Promise<string> => {
      const database = await db();
      const record = (await database.get('meta', 'faceKey')) as
        { key: string; value: string } | undefined;
      if (record?.value) return record.value;
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const key = btoa(String.fromCharCode(...bytes));
      await database.put('meta', { key: 'faceKey', value: key });
      return key;
    },
  };

  exportAll = async (): Promise<Record<string, unknown>> => {
    await this.requireUser();
    const database = await db();
    const data: Record<string, unknown> = {};
    for (const store of [
      'employees',
      'punches',
      'requests',
      'schedules',
      'holidays',
      'audit',
      'devices',
      'receipts',
      'seals',
      'faces',
    ]) {
      data[store] = await database.getAll(store);
    }
    data.settings = await this.settings.get();
    return data;
  };

  importAll = async (data: Record<string, unknown>): Promise<void> => {
    await this.requireUser();
    const database = await db();
    const stores = [
      'employees',
      'punches',
      'requests',
      'schedules',
      'holidays',
      'audit',
      'devices',
      'receipts',
      'seals',
      'faces',
    ];
    for (const store of stores) {
      const rows = data[store];
      if (!Array.isArray(rows)) continue;
      const tx = database.transaction(store, 'readwrite');
      for (const row of rows) await tx.objectStore(store).put(row);
      await tx.done;
    }
    if (data.settings) await database.put('meta', { key: 'settings', value: data.settings });
    await this.log('data.import', 'system', 'all', 'Importação de backup');
    this.emit();
  };

  async initialize(): Promise<void> {
    await this.ensureSeeded();
  }
}
