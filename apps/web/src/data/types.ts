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
  RequestStatus,
  Schedule,
  TimeRequest,
} from '@pontolivre/shared';

export type Unsubscribe = () => void;

export interface AuthSession {
  user: HrUser;
}

export interface EmployeeInput {
  name: string;
  registration: string;
  email?: string;
  phone?: string;
  cpf?: string;
  department: string;
  position: string;
  admissionDate: string;
  status: 'active' | 'inactive' | 'vacation';
  scheduleId: string;
  pinEnabled?: boolean;
  notes?: string;
  photo?: string;
  consentGranted?: boolean;
}

export interface PunchInput {
  employeeId: string;
  method: 'face' | 'name' | 'pin' | 'offline';
  deviceId?: string;
  /** Somente o adaptador local usa este valor. No Firebase o horário vem do servidor. */
  localNow?: number;
}

export interface PunchUpdate {
  newTime: string;
  justification: string;
  /** Mantido por compatibilidade com telas que já têm a data. */
  at?: number;
}

export interface RequestDecision {
  status: Exclude<RequestStatus, 'pending'>;
  note?: string;
}

export interface SealRecord {
  id: string;
  month: string;
  hash: string;
  count: number;
  createdAt: number;
  createdBy: string;
}

export interface SetupInput {
  name: string;
  email: string;
  password: string;
}

export interface DataAdapter {
  mode: 'firebase' | 'local';

  auth: {
    onAuthChange: (callback: (user: HrUser | null) => void) => Unsubscribe;
    getCurrentUser: () => Promise<HrUser | null>;
    signIn: (email: string, password: string) => Promise<HrUser>;
    signOut: () => Promise<void>;
    setupNeeded: () => Promise<boolean>;
    setupAdmin: (input: SetupInput) => Promise<void>;
  };

  publicEmployees: {
    list: () => Promise<PublicEmployee[]>;
    subscribe: (callback: (employees: PublicEmployee[]) => void) => Unsubscribe;
  };

  employees: {
    list: () => Promise<Employee[]>;
    get: (id: string) => Promise<Employee | null>;
    create: (input: EmployeeInput) => Promise<Employee>;
    update: (id: string, input: Partial<EmployeeInput>) => Promise<void>;
    setConsent: (id: string, granted: boolean) => Promise<void>;
    removeFace: (id: string) => Promise<void>;
  };

  punches: {
    create: (input: PunchInput) => Promise<Punch>;
    listByEmployee: (employeeId: string, startMs: number, endMs: number) => Promise<Punch[]>;
    listByRange: (startMs: number, endMs: number) => Promise<Punch[]>;
    subscribeToday: (callback: (punches: Punch[]) => void) => Unsubscribe;
    adjust: (punchId: string, update: PunchUpdate) => Promise<void>;
    cancel: (punchId: string, justification: string) => Promise<void>;
  };

  schedules: {
    list: () => Promise<Schedule[]>;
    create: (input: Omit<Schedule, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Schedule>;
    update: (id: string, input: Partial<Schedule>) => Promise<void>;
  };

  holidays: {
    list: () => Promise<Holiday[]>;
    create: (input: Omit<Holiday, 'id' | 'createdAt'>) => Promise<Holiday>;
    remove: (id: string) => Promise<void>;
  };

  requests: {
    list: () => Promise<TimeRequest[]>;
    get: (id: string) => Promise<TimeRequest | null>;
    listByEmployee: (employeeId: string) => Promise<TimeRequest[]>;
    create: (
      input: Omit<TimeRequest, 'id' | 'status' | 'createdAt' | 'decidedAt' | 'decidedBy'>,
    ) => Promise<TimeRequest>;
    decide: (id: string, decision: RequestDecision) => Promise<void>;
  };

  audit: {
    list: (limit?: number) => Promise<AuditEntry[]>;
  };

  devices: {
    list: () => Promise<KioskDevice[]>;
    create: (input: { name: string; location: string }) => Promise<KioskDevice>;
    setAuthorized: (id: string, authorized: boolean) => Promise<void>;
  };

  settings: {
    get: () => Promise<CompanySettings>;
    update: (input: Partial<CompanySettings>) => Promise<void>;
  };

  seals: {
    list: () => Promise<SealRecord[]>;
    create: (month: string, hash: string, count: number) => Promise<void>;
  };

  users: {
    list: () => Promise<HrUser[]>;
    create: (input: { name: string; email: string; password: string; role: HrRole }) => Promise<void>;
    updateRole: (uid: string, role: HrRole) => Promise<void>;
    deactivate: (uid: string) => Promise<void>;
  };

  receipts: {
    get: (id: string) => Promise<Receipt | null>;
  };

  faces: {
    save: (employeeId: string, template: FaceTemplate) => Promise<void>;
    get: (employeeId: string) => Promise<FaceTemplate | null>;
    list: () => Promise<Array<FaceTemplate & { employeeId: string }>>;
    remove: (employeeId: string) => Promise<void>;
    /** Chave AES-GCM compartilhada entre quiosques autorizados. */
    getKey: () => Promise<string>;
  };

  exportAll: () => Promise<Record<string, unknown>>;
  importAll: (data: Record<string, unknown>) => Promise<void>;
}

export interface Receipt {
  id: string;
  employeeId: string;
  employeeName: string;
  at: number;
  method: string;
  status: string;
}

export interface FaceTemplate {
  /** Vetor serializado do descritor facial, criptografado com AES-GCM. */
  iv: string;
  data: string;
  version: number;
  dims: number;
  updatedAt: number;
}

export interface PublicPunchView {
  employee: PublicEmployee;
  todayPunches: Punch[];
}

export const DEFAULT_SETTINGS: CompanySettings = {
  companyName: 'PontoLivre',
  faceThreshold: 0.62,
  faceMargin: 0.08,
  livenessEnabled: true,
  pinEnabled: false,
  minIntervalSeconds: 60,
  requireJustification: true,
  monthlyClosingDay: 25,
  lgpdRetentionMonths: 24,
  timezone: 'America/Sao_Paulo',
};

export const DEFAULT_SCHEDULES: Array<Omit<Schedule, 'id' | 'createdAt' | 'updatedAt'>> = [
  {
    name: 'Comercial 5x2',
    kind: '5x2',
    weekdays: [1, 2, 3, 4, 5],
    segments: [
      { start: '08:00', end: '12:00' },
      { start: '13:00', end: '17:00' },
    ],
    toleranceMinutes: 5,
    nightShift: false,
    minIntervalSeconds: 60,
    active: true,
  },
  {
    name: 'Comercial 6x1',
    kind: '6x1',
    weekdays: [1, 2, 3, 4, 5, 6],
    segments: [
      { start: '08:00', end: '12:00' },
      { start: '13:00', end: '17:00' },
    ],
    toleranceMinutes: 5,
    nightShift: false,
    minIntervalSeconds: 60,
    active: true,
  },
  {
    name: 'Plantão 12x36 diurno',
    kind: '12x36',
    weekdays: [],
    anchorDate: '2026-01-01',
    segments: [{ start: '07:00', end: '19:00' }],
    toleranceMinutes: 10,
    nightShift: false,
    minIntervalSeconds: 60,
    active: true,
  },
  {
    name: 'Plantão noturno 12x36',
    kind: '12x36',
    weekdays: [],
    anchorDate: '2026-01-01',
    segments: [{ start: '19:00', end: '07:00' }],
    toleranceMinutes: 10,
    nightShift: true,
    minIntervalSeconds: 60,
    active: true,
  },
  {
    name: 'Flexível',
    kind: 'flexible',
    weekdays: [1, 2, 3, 4, 5],
    segments: [{ start: '08:00', end: '17:00' }],
    toleranceMinutes: 15,
    nightShift: false,
    minIntervalSeconds: 60,
    active: true,
  },
];
