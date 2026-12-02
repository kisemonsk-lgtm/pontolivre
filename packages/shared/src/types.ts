/** Tipos de domínio compartilhados entre a web, o Firebase e o motor de cálculo. */

export type ISODate = string; // YYYY-MM-DD
export type EpochMs = number;

export type EmployeeStatus = 'active' | 'inactive' | 'vacation';

export interface FaceConsent {
  grantedAt: EpochMs | null;
  version: string;
  revokedAt?: EpochMs | null;
  ip?: string;
}

export interface Employee {
  id: string;
  registration: string;
  name: string;
  email?: string;
  phone?: string;
  cpf?: string;
  department: string;
  position: string;
  admissionDate: ISODate;
  terminationDate?: ISODate;
  status: EmployeeStatus;
  scheduleId: string;
  photo?: string;
  pinEnabled?: boolean;
  consent?: FaceConsent;
  notes?: string;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

/** Projeção pública usada na escolha por nome. Nunca inclui CPF, e-mail ou biometria. */
export interface PublicEmployee {
  id: string;
  name: string;
  registration: string;
  photo?: string;
  status: EmployeeStatus;
  /** Jornada associada — dado não pessoal, necessário ao espelho sem login. */
  scheduleId?: string;
}

export type ScheduleKind = '5x2' | '6x1' | '12x36' | 'flexible' | 'custom';

export interface ScheduleSegment {
  /** HH:MM */
  start: string;
  /** HH:MM */
  end: string;
}

export interface Schedule {
  id: string;
  name: string;
  kind: ScheduleKind;
  /** 0 = domingo ... 6 = sábado. Para 12x36 o dia de referência é o início do turno. */
  weekdays: number[];
  /** Data de referência do ciclo 12x36 (primeiro dia trabalhado). */
  anchorDate?: ISODate;
  segments: ScheduleSegment[];
  toleranceMinutes: number;
  nightShift: boolean;
  /** Intervalo mínimo entre batidas, em segundos. */
  minIntervalSeconds: number;
  active: boolean;
  createdAt: EpochMs;
  updatedAt: EpochMs;
}

export type PunchMethod = 'face' | 'name' | 'pin' | 'manual' | 'offline';
export type PunchStatus = 'valid' | 'cancelled' | 'pending_review';
export type PunchOrigin = 'employee' | 'kiosk' | 'hr' | 'offline';

export interface Punch {
  id: string;
  employeeId: string;
  /** Instante da batida, sempre definido pelo servidor (ou pelo adaptador local). */
  at: EpochMs;
  method: PunchMethod;
  origin: PunchOrigin;
  status: PunchStatus;
  /** Hash encadeado para detectar adulteração posterior. */
  hash: string;
  prevHash: string;
  deviceId?: string;
  justification?: string;
  createdBy?: string;
  createdAt: EpochMs;
}

export interface Holiday {
  id: string;
  date: ISODate;
  name: string;
  scope: 'national' | 'state' | 'city' | 'company';
  createdAt: EpochMs;
}

export type RequestKind = 'justification' | 'certificate' | 'forgot' | 'adjustment' | 'vacation';
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface TimeRequest {
  id: string;
  employeeId: string;
  kind: RequestKind;
  /** Data de referência da solicitação. */
  date: ISODate;
  reason: string;
  attachmentName?: string;
  attachmentData?: string;
  status: RequestStatus;
  createdAt: EpochMs;
  decidedAt?: EpochMs;
  decidedBy?: string;
  decisionNote?: string;
}

export interface AuditEntry {
  id: string;
  at: EpochMs;
  actorUid: string;
  actorEmail: string;
  action: string;
  entity: string;
  entityId: string;
  justification: string;
  before?: unknown;
  after?: unknown;
}

export interface KioskDevice {
  id: string;
  name: string;
  location: string;
  /** Código exibido no aparelho, usado apenas no cadastro. */
  pairingCode: string;
  authorized: boolean;
  revokedAt?: EpochMs | null;
  lastSeenAt?: EpochMs | null;
  createdAt: EpochMs;
}

export type HrRole = 'admin' | 'assistant';

export interface HrUser {
  uid: string;
  email: string;
  name: string;
  role: HrRole;
  active: boolean;
  createdAt: EpochMs;
}

export interface CompanySettings {
  companyName: string;
  faceThreshold: number;
  faceMargin: number;
  livenessEnabled: boolean;
  pinEnabled: boolean;
  minIntervalSeconds: number;
  requireJustification: boolean;
  monthlyClosingDay: number;
  lgpdRetentionMonths: number;
  timezone: string;
}

export interface DaySummary {
  date: ISODate;
  employeeId: string;
  /** Dia posterior à data de referência: aparece no espelho, mas não entra nos totais. */
  isFuture: boolean;
  /** Dia corrente: jornada prevista é parcial e o saldo ainda está em andamento. */
  isToday: boolean;
  expectedMinutes: number;
  /** Jornada prevista proporcional até o instante de referência (apenas para o dia corrente). */
  expectedSoFarMinutes: number;
  workedMinutes: number;
  overtimeMinutes: number;
  deficitMinutes: number;
  nightMinutes: number;
  nightPayableMinutes: number;
  balanceMinutes: number;
  missingPunches: number;
  isHoliday: boolean;
  isWorkingDay: boolean;
  intervals: Array<{ start: EpochMs; end: EpochMs }>;
}

export interface MonthSummary {
  employeeId: string;
  month: string; // YYYY-MM
  days: DaySummary[];
  totals: {
    expectedMinutes: number;
    workedMinutes: number;
    overtimeMinutes: number;
    deficitMinutes: number;
    nightMinutes: number;
    nightPayableMinutes: number;
    balanceMinutes: number;
  };
}
