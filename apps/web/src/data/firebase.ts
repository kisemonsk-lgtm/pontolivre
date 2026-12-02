import { initializeApp, getApps, deleteApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  connectAuthEmulator,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit as queryLimit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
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
import { DEFAULT_SETTINGS } from './types';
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
import { randomId } from '../lib/utils';

const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-pontolivre';
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
  projectId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:demo',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
};

const app = getApps().length > 0 ? getApps()[0]! : initializeApp(firebaseConfig);
const auth: Auth = getAuth(app);

let firestore: Firestore;
try {
  firestore = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
} catch {
  firestore = getFirestore(app);
}
const db = firestore;

const useEmulators = import.meta.env.VITE_USE_EMULATORS !== 'false';
let emulatorsConnected = false;
if (useEmulators && !emulatorsConnected) {
  try {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8081);
    emulatorsConnected = true;
  } catch {
    /* emuladores já conectados */
  }
}

function millis(value: unknown): number {
  if (typeof value === 'number') return value;
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function toPunch(id: string, data: Record<string, unknown>): Punch {
  return {
    id,
    employeeId: String(data.employeeId ?? ''),
    at: millis(data.at),
    method: (data.method as Punch['method']) ?? 'name',
    origin: (data.origin as Punch['origin']) ?? 'employee',
    status: (data.status as Punch['status']) ?? 'valid',
    hash: String(data.hash ?? ''),
    prevHash: String(data.prevHash ?? ''),
    deviceId: data.deviceId ? String(data.deviceId) : undefined,
    justification: data.justification ? String(data.justification) : undefined,
    createdBy: data.createdBy ? String(data.createdBy) : undefined,
    createdAt: millis(data.createdAt),
  };
}

function toEmployee(id: string, data: Record<string, unknown>): Employee {
  return {
    id,
    name: String(data.name ?? ''),
    registration: String(data.registration ?? ''),
    email: data.email ? String(data.email) : undefined,
    phone: data.phone ? String(data.phone) : undefined,
    cpf: data.cpf ? String(data.cpf) : undefined,
    department: String(data.department ?? ''),
    position: String(data.position ?? ''),
    admissionDate: String(data.admissionDate ?? ''),
    terminationDate: data.terminationDate ? String(data.terminationDate) : undefined,
    status: (data.status as Employee['status']) ?? 'active',
    scheduleId: String(data.scheduleId ?? ''),
    photo: data.photo ? String(data.photo) : undefined,
    pinEnabled: Boolean(data.pinEnabled),
    notes: data.notes ? String(data.notes) : undefined,
    consent: data.consent as Employee['consent'],
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  };
}

function toRequest(id: string, data: Record<string, unknown>): TimeRequest {
  return {
    id,
    employeeId: String(data.employeeId ?? ''),
    kind: (data.kind as TimeRequest['kind']) ?? 'other',
    date: String(data.date ?? ''),
    reason: String(data.reason ?? ''),
    attachmentName: data.attachmentName ? String(data.attachmentName) : undefined,
    attachmentData: data.attachmentData ? String(data.attachmentData) : undefined,
    status: (data.status as TimeRequest['status']) ?? 'pending',
    createdAt: millis(data.createdAt),
    decidedAt: data.decidedAt ? millis(data.decidedAt) : undefined,
    decidedBy: data.decidedBy ? String(data.decidedBy) : undefined,
    decisionNote: data.decisionNote ? String(data.decisionNote) : undefined,
  };
}

function toAuditEntry(id: string, data: Record<string, unknown>): AuditEntry {
  return {
    id,
    at: millis(data.at),
    actorUid: String(data.actorUid ?? ''),
    actorEmail: String(data.actorEmail ?? ''),
    action: String(data.action ?? ''),
    entity: String(data.entity ?? ''),
    entityId: String(data.entityId ?? ''),
    justification: String(data.justification ?? ''),
    before: data.before ?? null,
    after: data.after ?? null,
  };
}

function friendlyAuthError(error: unknown): Error {
  const code = (error as { code?: string }).code ?? '';
  if (
    code.includes('invalid-credential') ||
    code.includes('wrong-password') ||
    code.includes('user-not-found')
  ) {
    return new Error('E-mail ou senha incorretos.');
  }
  if (code.includes('too-many-requests'))
    return new Error('Muitas tentativas. Tente novamente em alguns minutos.');
  if (code.includes('email-already-in-use')) return new Error('Este e-mail já está cadastrado.');
  if (code.includes('weak-password'))
    return new Error('A senha precisa ter pelo menos 8 caracteres.');
  return error instanceof Error ? error : new Error('Não foi possível concluir a operação.');
}

export class FirebaseAdapter implements DataAdapter {
  readonly mode = 'firebase' as const;
  private cachedUser: HrUser | null = null;

  private async readHrUser(uid: string): Promise<HrUser | null> {
    const snapshot = await getDoc(doc(db, 'users', uid));
    if (!snapshot.exists()) return null;
    const data = snapshot.data();
    if (data.active === false) return null;
    return {
      uid,
      email: String(data.email ?? ''),
      name: String(data.name ?? ''),
      role: (data.role as HrRole) ?? 'assistant',
      active: true,
      createdAt: millis(data.createdAt),
    };
  }

  private async guard(): Promise<HrUser> {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Acesso restrito. Entre com sua conta do RH.');
    const user = this.cachedUser?.uid === uid ? this.cachedUser : await this.readHrUser(uid);
    if (!user) throw new Error('Sua conta não tem acesso ao RH.');
    this.cachedUser = user;
    return user;
  }

  private async log(
    action: string,
    entity: string,
    entityId: string,
    justification: string,
    before?: unknown,
    after?: unknown,
  ): Promise<void> {
    const user = await this.guard();
    await setDoc(doc(collection(db, 'audit')), {
      at: serverTimestamp(),
      actorUid: user.uid,
      actorEmail: user.email,
      action,
      entity,
      entityId,
      justification,
      before: before ?? null,
      after: after ?? null,
    });
  }

  private publicDoc(employee: Employee): Omit<PublicEmployee, 'id'> {
    return {
      name: employee.name,
      registration: employee.registration,
      photo: employee.photo,
      status: employee.status,
      scheduleId: employee.scheduleId,
    };
  }

  private async writeEmployee(employee: Employee, previous?: Employee | null): Promise<void> {
    const batch = writeBatch(db);
    const { id, ...data } = employee;
    batch.set(doc(db, 'employees', id), { ...data, updatedAt: serverTimestamp() }, { merge: true });
    if (employee.status === 'inactive') {
      batch.delete(doc(db, 'publicEmployees', id));
    } else {
      batch.set(doc(db, 'publicEmployees', id), this.publicDoc(employee));
    }
    if (previous && previous.status !== 'inactive' && employee.status === 'inactive') {
      batch.delete(doc(db, 'publicEmployees', id));
    }
    await batch.commit();
  }

  auth = {
    onAuthChange: (callback: (user: HrUser | null) => void): (() => void) => {
      return onAuthStateChanged(auth, async (firebaseUser) => {
        if (!firebaseUser) {
          this.cachedUser = null;
          callback(null);
          return;
        }
        const user = await this.readHrUser(firebaseUser.uid);
        this.cachedUser = user;
        callback(user);
      });
    },
    getCurrentUser: async (): Promise<HrUser | null> => {
      if (!auth.currentUser) return null;
      return this.readHrUser(auth.currentUser.uid);
    },
    signIn: async (email: string, password: string): Promise<HrUser> => {
      try {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        const user = await this.readHrUser(credential.user.uid);
        if (!user) {
          await firebaseSignOut(auth);
          throw new Error('Sua conta não tem acesso ao RH.');
        }
        this.cachedUser = user;
        return user;
      } catch (error) {
        throw friendlyAuthError(error);
      }
    },
    signOut: async (): Promise<void> => {
      await firebaseSignOut(auth);
      this.cachedUser = null;
    },
    setupNeeded: async (): Promise<boolean> => {
      const snapshot = await getDoc(doc(db, 'settings', 'bootstrap'));
      return !snapshot.exists() || snapshot.data().completed !== true;
    },
    setupAdmin: async (input: SetupInput): Promise<void> => {
      const credential = await createUserWithEmailAndPassword(
        auth,
        input.email.trim(),
        input.password,
      );
      const uid = credential.user.uid;
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid), {
        name: input.name,
        email: input.email.trim().toLowerCase(),
        role: 'admin',
        active: true,
        createdAt: Date.now(),
      });
      batch.set(doc(db, 'settings', 'bootstrap'), {
        completed: true,
        createdBy: uid,
        createdAt: Date.now(),
      });
      batch.set(doc(db, 'settings', 'main'), { ...DEFAULT_SETTINGS }, { merge: true });
      await batch.commit();
      await this.log(
        'system.bootstrap',
        'settings',
        'bootstrap',
        'Configuração inicial do sistema',
      );
    },
  };

  publicEmployees = {
    list: async (): Promise<PublicEmployee[]> => {
      const snapshot = await getDocs(
        query(collection(db, 'publicEmployees'), orderBy('name'), queryLimit(500)),
      );
      return snapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<PublicEmployee, 'id'>),
      }));
    },
    subscribe: (callback: (employees: PublicEmployee[]) => void): (() => void) => {
      return onSnapshot(
        query(collection(db, 'publicEmployees'), orderBy('name'), queryLimit(500)),
        (snapshot) => {
          callback(
            snapshot.docs.map((item) => ({
              id: item.id,
              ...(item.data() as Omit<PublicEmployee, 'id'>),
            })),
          );
        },
        () => callback([]),
      );
    },
  };

  employees = {
    list: async (): Promise<Employee[]> => {
      await this.guard();
      const snapshot = await getDocs(query(collection(db, 'employees'), orderBy('name')));
      return snapshot.docs.map((item) => toEmployee(item.id, item.data()));
    },
    get: async (id: string): Promise<Employee | null> => {
      const snapshot = await getDoc(doc(db, 'employees', id));
      return snapshot.exists() ? toEmployee(id, snapshot.data()) : null;
    },
    create: async (input: EmployeeInput): Promise<Employee> => {
      const now = Date.now();
      const id = randomId(14);
      const employee: Employee = {
        id,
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
      await this.writeEmployee(employee);
      await this.log('employee.create', 'employees', id, 'Cadastro de funcionário', null, employee);
      return employee;
    },
    update: async (id: string, input: Partial<EmployeeInput>): Promise<void> => {
      const snapshot = await getDoc(doc(db, 'employees', id));
      if (!snapshot.exists()) throw new Error('Funcionário não encontrado.');
      const before = toEmployee(id, snapshot.data());
      const { consentGranted, ...rest } = input;
      const after: Employee = {
        ...before,
        ...rest,
        updatedAt: Date.now(),
        consent:
          consentGranted === undefined
            ? before.consent
            : consentGranted
              ? { grantedAt: Date.now(), version: '1.0' }
              : {
                  grantedAt: before.consent?.grantedAt ?? null,
                  version: '1.0',
                  revokedAt: Date.now(),
                },
      };
      await this.writeEmployee(after, before);
      await this.log('employee.update', 'employees', id, 'Alteração cadastral', before, after);
    },
    setConsent: async (id: string, granted: boolean): Promise<void> => {
      await this.employees.update(id, { consentGranted: granted });
    },
    removeFace: async (id: string): Promise<void> => {
      await deleteDoc(doc(db, 'faceTemplates', id));
      await this.employees.update(id, { consentGranted: false });
    },
  };

  punches = {
    create: async (input: PunchInput): Promise<Punch> => {
      const publicSnapshot = await getDoc(doc(db, 'publicEmployees', input.employeeId));
      if (!publicSnapshot.exists()) throw new Error('Funcionário não encontrado ou inativo.');
      const employee = publicSnapshot.data();
      const id = randomId(20);
      const batch = writeBatch(db);
      const punchRef = doc(db, 'punches', id);
      batch.set(punchRef, {
        employeeId: input.employeeId,
        at: serverTimestamp(),
        method: input.method,
        origin: input.deviceId ? 'kiosk' : input.method === 'offline' ? 'offline' : 'employee',
        status: input.method === 'offline' ? 'pending_review' : 'valid',
        deviceId: input.deviceId ?? null,
        hash: '',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'receipts', id), {
        employeeId: input.employeeId,
        employeeName: String(employee.name ?? ''),
        at: serverTimestamp(),
        method: input.method,
        status: input.method === 'offline' ? 'pending_review' : 'valid',
      });
      await batch.commit();
      const saved = await getDoc(punchRef);
      if (saved.exists()) return toPunch(id, saved.data());
      const now = Date.now();
      return {
        id,
        employeeId: input.employeeId,
        at: now,
        method: input.method,
        origin: input.deviceId ? 'kiosk' : 'employee',
        status: input.method === 'offline' ? 'pending_review' : 'valid',
        hash: '',
        prevHash: '',
        createdAt: now,
      };
    },
    listByEmployee: async (
      employeeId: string,
      startMs: number,
      endMs: number,
    ): Promise<Punch[]> => {
      const snapshot = await getDocs(
        query(
          collection(db, 'punches'),
          where('employeeId', '==', employeeId),
          where('at', '>=', Timestamp.fromMillis(startMs)),
          where('at', '<=', Timestamp.fromMillis(endMs)),
          orderBy('at'),
        ),
      );
      return snapshot.docs.map((item) => toPunch(item.id, item.data()));
    },
    listByRange: async (startMs: number, endMs: number): Promise<Punch[]> => {
      const snapshot = await getDocs(
        query(
          collection(db, 'punches'),
          where('at', '>=', Timestamp.fromMillis(startMs)),
          where('at', '<=', Timestamp.fromMillis(endMs)),
          orderBy('at'),
        ),
      );
      return snapshot.docs.map((item) => toPunch(item.id, item.data()));
    },
    subscribeToday: (callback: (punches: Punch[]) => void): (() => void) => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      return onSnapshot(
        query(
          collection(db, 'punches'),
          where('at', '>=', Timestamp.fromMillis(start.getTime())),
          orderBy('at'),
        ),
        (snapshot) => callback(snapshot.docs.map((item) => toPunch(item.id, item.data()))),
        () => callback([]),
      );
    },
    adjust: async (punchId: string, update: PunchUpdate): Promise<void> => {
      if (!update.justification || update.justification.trim().length < 10) {
        throw new Error('Justificativa obrigatória.');
      }
      const ref = doc(db, 'punches', punchId);
      const snapshot = await getDoc(ref);
      if (!snapshot.exists()) throw new Error('Batida não encontrada.');
      const before = toPunch(punchId, snapshot.data());
      const date = new Date(before.at);
      const [hours, minutes] = update.newTime.split(':').map(Number);
      date.setHours(hours ?? 0, minutes ?? 0, 0, 0);
      await updateDoc(ref, {
        at: Timestamp.fromMillis(date.getTime()),
        justification: update.justification,
        editedAt: serverTimestamp(),
      });
      await this.log('punch.adjust', 'punches', punchId, update.justification, before, {
        ...before,
        at: date.getTime(),
      });
    },
    cancel: async (punchId: string, justification: string): Promise<void> => {
      if (!justification || justification.trim().length < 10) {
        throw new Error('Justificativa obrigatória.');
      }
      const ref = doc(db, 'punches', punchId);
      const snapshot = await getDoc(ref);
      if (!snapshot.exists()) throw new Error('Batida não encontrada.');
      const before = toPunch(punchId, snapshot.data());
      await updateDoc(ref, { status: 'cancelled', justification, cancelledAt: serverTimestamp() });
      await this.log('punch.cancel', 'punches', punchId, justification, before, {
        ...before,
        status: 'cancelled',
      });
    },
  };

  schedules = {
    list: async (): Promise<Schedule[]> => {
      const snapshot = await getDocs(collection(db, 'schedules'));
      return snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }) as Schedule)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    },
    create: async (input: Omit<Schedule, 'id' | 'createdAt' | 'updatedAt'>): Promise<Schedule> => {
      const id = randomId(12);
      const now = Date.now();
      const schedule: Schedule = { ...input, id, createdAt: now, updatedAt: now };
      await setDoc(doc(db, 'schedules', id), schedule);
      await this.log('schedule.create', 'schedules', id, 'Criação de jornada', null, schedule);
      return schedule;
    },
    update: async (id: string, input: Partial<Schedule>): Promise<void> => {
      const snapshot = await getDoc(doc(db, 'schedules', id));
      if (!snapshot.exists()) throw new Error('Jornada não encontrada.');
      await updateDoc(doc(db, 'schedules', id), { ...input, updatedAt: Date.now() });
      await this.log(
        'schedule.update',
        'schedules',
        id,
        'Alteração de jornada',
        snapshot.data(),
        input,
      );
    },
  };

  holidays = {
    list: async (): Promise<Holiday[]> => {
      const snapshot = await getDocs(collection(db, 'holidays'));
      return snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }) as Holiday)
        .sort((a, b) => a.date.localeCompare(b.date));
    },
    create: async (input: Omit<Holiday, 'id' | 'createdAt'>): Promise<Holiday> => {
      const id = randomId(12);
      const holiday: Holiday = { ...input, id, createdAt: Date.now() };
      await setDoc(doc(db, 'holidays', id), holiday);
      await this.log('holiday.create', 'holidays', id, 'Cadastro de feriado', null, holiday);
      return holiday;
    },
    remove: async (id: string): Promise<void> => {
      const snapshot = await getDoc(doc(db, 'holidays', id));
      await deleteDoc(doc(db, 'holidays', id));
      await this.log('holiday.remove', 'holidays', id, 'Remoção de feriado', snapshot.data(), null);
    },
  };

  requests = {
    list: async (): Promise<TimeRequest[]> => {
      await this.guard();
      const snapshot = await getDocs(
        query(collection(db, 'requests'), orderBy('createdAt', 'desc'), queryLimit(300)),
      );
      return snapshot.docs.map((item) => toRequest(item.id, item.data()));
    },
    listByEmployee: async (employeeId: string): Promise<TimeRequest[]> => {
      const snapshot = await getDocs(
        query(
          collection(db, 'requests'),
          where('employeeId', '==', employeeId),
          orderBy('createdAt', 'desc'),
        ),
      );
      return snapshot.docs.map((item) => toRequest(item.id, item.data()));
    },
    get: async (id: string): Promise<TimeRequest | null> => {
      const snapshot = await getDoc(doc(db, 'requests', id));
      return snapshot.exists() ? toRequest(id, snapshot.data()) : null;
    },
    create: async (
      input: Omit<TimeRequest, 'id' | 'status' | 'createdAt' | 'decidedAt' | 'decidedBy'>,
    ): Promise<TimeRequest> => {
      const id = randomId(16);
      await setDoc(doc(db, 'requests', id), {
        ...input,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      return { ...input, id, status: 'pending', createdAt: Date.now() };
    },
    decide: async (id: string, decision: RequestDecision): Promise<void> => {
      const user = await this.guard();
      const snapshot = await getDoc(doc(db, 'requests', id));
      if (!snapshot.exists()) throw new Error('Solicitação não encontrada.');
      await updateDoc(doc(db, 'requests', id), {
        status: decision.status,
        decidedAt: serverTimestamp(),
        decidedBy: user.uid,
        decisionNote: decision.note ?? null,
      });
      await this.log(
        `request.${decision.status}`,
        'requests',
        id,
        decision.note || 'Decisão',
        snapshot.data(),
        {
          ...snapshot.data(),
          status: decision.status,
        },
      );
    },
  };

  audit = {
    list: async (max = 200): Promise<AuditEntry[]> => {
      await this.guard();
      const snapshot = await getDocs(
        query(collection(db, 'audit'), orderBy('at', 'desc'), queryLimit(max)),
      );
      return snapshot.docs.map((item) => toAuditEntry(item.id, item.data()));
    },
  };

  devices = {
    list: async (): Promise<KioskDevice[]> => {
      await this.guard();
      const snapshot = await getDocs(collection(db, 'devices'));
      return snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }) as KioskDevice)
        .sort((a, b) => b.createdAt - a.createdAt);
    },
    create: async (input: { name: string; location: string }): Promise<KioskDevice> => {
      const id = randomId(12);
      const device: KioskDevice = {
        id,
        name: input.name,
        location: input.location,
        pairingCode: String(Math.floor(100000 + Math.random() * 900000)),
        authorized: true,
        createdAt: Date.now(),
        lastSeenAt: Date.now(),
      };
      await setDoc(doc(db, 'devices', id), device);
      await this.log('device.create', 'devices', id, 'Cadastro de quiosque', null, device);
      return device;
    },
    setAuthorized: async (id: string, authorized: boolean): Promise<void> => {
      const snapshot = await getDoc(doc(db, 'devices', id));
      await updateDoc(doc(db, 'devices', id), {
        authorized,
        revokedAt: authorized ? null : Date.now(),
      });
      await this.log(
        authorized ? 'device.authorize' : 'device.revoke',
        'devices',
        id,
        'Autorização de quiosque',
        snapshot.data(),
        { authorized },
      );
    },
  };

  settings = {
    get: async (): Promise<CompanySettings> => {
      const snapshot = await getDoc(doc(db, 'settings', 'main'));
      return {
        ...DEFAULT_SETTINGS,
        ...(snapshot.exists() ? snapshot.data() : {}),
      } as CompanySettings;
    },
    update: async (input: Partial<CompanySettings>): Promise<void> => {
      const before = await this.settings.get();
      await setDoc(doc(db, 'settings', 'main'), input, { merge: true });
      await this.log('settings.update', 'settings', 'main', 'Alteração de configurações', before, {
        ...before,
        ...input,
      });
    },
  };

  seals = {
    list: async (): Promise<SealRecord[]> => {
      await this.guard();
      const snapshot = await getDocs(collection(db, 'seals'));
      return snapshot.docs.map((item) => {
        const data = item.data();
        return {
          id: item.id,
          month: String(data.month ?? ''),
          hash: String(data.hash ?? ''),
          count: Number(data.count ?? 0),
          createdAt: millis(data.createdAt),
          createdBy: String(data.createdBy ?? ''),
        };
      });
    },
    create: async (month: string, hash: string, count: number): Promise<void> => {
      const user = await this.guard();
      const id = randomId(12);
      await setDoc(doc(db, 'seals', id), {
        month,
        hash,
        count,
        createdAt: serverTimestamp(),
        createdBy: user.uid,
      });
      await this.log('month.seal', 'seals', id, `Fechamento do mês ${month}`, null, {
        id,
        month,
        hash,
        count,
      });
    },
  };

  users = {
    list: async (): Promise<HrUser[]> => {
      await this.guard();
      const snapshot = await getDocs(collection(db, 'users'));
      return snapshot.docs.map((item) => {
        const data = item.data();
        return {
          uid: item.id,
          email: String(data.email ?? ''),
          name: String(data.name ?? ''),
          role: (data.role as HrRole) ?? 'assistant',
          active: data.active !== false,
          createdAt: millis(data.createdAt),
        };
      });
    },
    create: async (input: {
      name: string;
      email: string;
      password: string;
      role: HrRole;
    }): Promise<void> => {
      await this.guard();
      const secondary = initializeApp(firebaseConfig, `secondary-${Date.now()}`);
      try {
        const secondaryAuth = getAuth(secondary);
        if (useEmulators)
          connectAuthEmulator(secondaryAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
        const credential = await createUserWithEmailAndPassword(
          secondaryAuth,
          input.email.trim(),
          input.password,
        );
        const uid = credential.user.uid;
        await setDoc(doc(db, 'users', uid), {
          name: input.name,
          email: input.email.trim().toLowerCase(),
          role: input.role,
          active: true,
          createdAt: Date.now(),
        });
        await this.log('user.create', 'users', uid, 'Criação de usuário do RH', null, {
          email: input.email,
          role: input.role,
        });
      } catch (error) {
        throw friendlyAuthError(error);
      } finally {
        await deleteApp(secondary).catch(() => undefined);
      }
    },
    updateRole: async (uid: string, role: HrRole): Promise<void> => {
      await this.guard();
      await updateDoc(doc(db, 'users', uid), { role });
      await this.log('user.role', 'users', uid, 'Alteração de papel', null, { role });
    },
    deactivate: async (uid: string): Promise<void> => {
      const user = await this.guard();
      if (user.uid === uid) throw new Error('Você não pode desativar a própria conta.');
      await updateDoc(doc(db, 'users', uid), { active: false });
      await this.log('user.deactivate', 'users', uid, 'Desativação de usuário');
    },
  };

  receipts = {
    get: async (id: string): Promise<Receipt | null> => {
      const snapshot = await getDoc(doc(db, 'receipts', id));
      if (!snapshot.exists()) return null;
      const data = snapshot.data();
      return {
        id,
        employeeId: String(data.employeeId ?? ''),
        employeeName: String(data.employeeName ?? ''),
        at: millis(data.at),
        method: String(data.method ?? ''),
        status: String(data.status ?? ''),
      };
    },
  };

  faces = {
    save: async (employeeId: string, template: FaceTemplate): Promise<void> => {
      await setDoc(doc(db, 'faceTemplates', employeeId), template);
      await this.log(
        'face.enroll',
        'faceTemplates',
        employeeId,
        'Cadastro biométrico com consentimento',
      );
    },
    get: async (employeeId: string): Promise<FaceTemplate | null> => {
      const snapshot = await getDoc(doc(db, 'faceTemplates', employeeId));
      return snapshot.exists() ? (snapshot.data() as FaceTemplate) : null;
    },
    list: async (): Promise<Array<FaceTemplate & { employeeId: string }>> => {
      await this.guard();
      const snapshot = await getDocs(collection(db, 'faceTemplates'));
      return snapshot.docs.map((item) => ({
        ...(item.data() as FaceTemplate),
        employeeId: item.id,
      }));
    },
    remove: async (employeeId: string): Promise<void> => {
      await deleteDoc(doc(db, 'faceTemplates', employeeId));
      await this.log('face.delete', 'faceTemplates', employeeId, 'Exclusão de biometria');
    },
    getKey: async (): Promise<string> => {
      const ref = doc(db, 'faceKeys', 'main');
      const snapshot = await getDoc(ref);
      if (snapshot.exists() && typeof snapshot.data().key === 'string') {
        return snapshot.data().key as string;
      }
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const key = btoa(String.fromCharCode(...bytes));
      await setDoc(ref, { key, createdAt: Date.now() });
      await this.log('face.key', 'faceKeys', 'main', 'Criação da chave de biometria');
      return key;
    },
  };

  exportAll = async (): Promise<Record<string, unknown>> => {
    await this.guard();
    const data: Record<string, unknown> = {};
    for (const name of [
      'employees',
      'punches',
      'requests',
      'schedules',
      'holidays',
      'audit',
      'devices',
      'seals',
    ]) {
      const snapshot = await getDocs(collection(db, name));
      data[name] = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    }
    data.settings = await this.settings.get();
    return data;
  };

  importAll = async (data: Record<string, unknown>): Promise<void> => {
    await this.guard();
    for (const name of ['employees', 'schedules', 'holidays']) {
      const rows = data[name];
      if (!Array.isArray(rows)) continue;
      const batch = writeBatch(db);
      for (const row of rows as Array<Record<string, unknown>>) {
        if (!row.id) continue;
        batch.set(doc(db, name, String(row.id)), row);
      }
      await batch.commit();
    }
    await this.log('data.import', 'system', 'all', 'Importação de backup');
  };
}
