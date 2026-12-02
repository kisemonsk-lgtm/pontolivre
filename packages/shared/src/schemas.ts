import { z } from 'zod';

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida');
export const hhmmSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário inválido');

export const scheduleKindSchema = z.enum(['5x2', '6x1', '12x36', 'flexible', 'custom']);

export const scheduleSchema = z.object({
  name: z.string().min(2, 'Informe um nome').max(80),
  kind: scheduleKindSchema,
  weekdays: z.array(z.number().int().min(0).max(6)),
  segments: z
    .array(z.object({ start: hhmmSchema, end: hhmmSchema }))
    .min(1, 'Adicione ao menos um período'),
  toleranceMinutes: z.number().int().min(0).max(120),
  nightShift: z.boolean(),
  minIntervalSeconds: z.number().int().min(30).max(3600),
  active: z.boolean(),
  anchorDate: isoDateSchema.optional(),
});

export const employeeSchema = z.object({
  name: z.string().min(3, 'Nome muito curto').max(120),
  registration: z.string().min(1, 'Informe a matrícula').max(30),
  email: z.union([z.string().email('E-mail inválido'), z.literal('')]).optional(),
  phone: z.string().max(30).optional(),
  cpf: z
    .union([
      z.string().regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$|^\d{11}$/, 'CPF inválido'),
      z.literal(''),
    ])
    .optional(),
  department: z.string().min(1, 'Informe o departamento').max(80),
  position: z.string().min(1, 'Informe o cargo').max(80),
  admissionDate: isoDateSchema,
  status: z.enum(['active', 'inactive', 'vacation']).default('active'),
  scheduleId: z.string().min(1, 'Escolha uma jornada'),
  pinEnabled: z.boolean().optional(),
  notes: z.string().max(1000).optional(),
});
export type EmployeeForm = z.infer<typeof employeeSchema>;

export const punchRequestSchema = z.object({
  employeeId: z.string().min(1),
  method: z.enum(['face', 'name', 'pin', 'offline']),
  deviceId: z.string().optional(),
});

export const requestSchema = z.object({
  employeeId: z.string().min(1),
  kind: z.enum(['justification', 'certificate', 'forgot', 'adjustment', 'vacation']),
  date: isoDateSchema,
  reason: z.string().min(10, 'Descreva com pelo menos 10 caracteres').max(2000),
  attachmentName: z.string().max(200).optional(),
  attachmentData: z.string().max(950_000).optional(),
});
export type RequestForm = z.infer<typeof requestSchema>;

export const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Mínimo de 8 caracteres'),
});

export const settingsSchema = z.object({
  companyName: z.string().min(2).max(120),
  faceThreshold: z.number().min(0.3).max(0.95),
  faceMargin: z.number().min(0.02).max(0.3),
  livenessEnabled: z.boolean(),
  pinEnabled: z.boolean(),
  minIntervalSeconds: z.number().int().min(30).max(3600),
  monthlyClosingDay: z.number().int().min(1).max(28),
  lgpdRetentionMonths: z.number().int().min(1).max(120),
});

export const deviceSchema = z.object({
  name: z.string().min(2).max(80),
  location: z.string().min(2).max(120),
});

export const holidaySchema = z.object({
  date: isoDateSchema,
  name: z.string().min(2).max(80),
  scope: z.enum(['national', 'state', 'city', 'company']),
});

export const adjustmentSchema = z.object({
  punchId: z.string().min(1),
  newTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário inválido'),
  justification: z.string().min(10, 'Justificativa obrigatória').max(1000),
});
