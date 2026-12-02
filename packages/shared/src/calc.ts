import type {
  DaySummary,
  EpochMs,
  Holiday,
  ISODate,
  MonthSummary,
  Punch,
  Schedule,
} from './types';
import {
  MS_MINUTE,
  addDays,
  daysInMonth,
  fromDateKey,
  nightMinutesBetween,
  nightPayableMinutes,
  overlapMinutes,
  parseHHMM,
  toDateKey,
  weekdayOf,
} from './time';

export interface DayCalcInput {
  employeeId: string;
  date: ISODate;
  punches: Punch[];
  schedule: Schedule;
  isHoliday: boolean;
}

export interface CalcOptions {
  /** Ignora horário de verão e usa o fuso local do dispositivo. */
  timezoneOffsetMinutes?: number;
}

function segmentsForDay(schedule: Schedule, date: ISODate): Array<{ start: EpochMs; end: EpochMs }> {
  const base = fromDateKey(date).getTime();
  return schedule.segments.map((segment) => {
    const start = base + parseHHMM(segment.start) * MS_MINUTE;
    let end = base + parseHHMM(segment.end) * MS_MINUTE;
    if (end <= start) end += 24 * 60 * MS_MINUTE;
    return { start, end };
  });
}

export function isScheduledWorkday(schedule: Schedule, date: ISODate): boolean {
  if (schedule.kind === 'flexible') return weekdayOf(date) >= 1 && weekdayOf(date) <= 5;
  if (schedule.kind === '12x36' && schedule.anchorDate) {
    const anchor = fromDateKey(schedule.anchorDate).getTime();
    const current = fromDateKey(date).getTime();
    const diff = Math.round((current - anchor) / (24 * 60 * MS_MINUTE));
    return ((diff % 2) + 2) % 2 === 0;
  }
  return schedule.weekdays.includes(weekdayOf(date));
}

export function expectedMinutesForDay(schedule: Schedule, date: ISODate, isHoliday: boolean): number {
  if (isHoliday) return 0;
  if (!isScheduledWorkday(schedule, date)) return 0;
  return schedule.segments.reduce((total, segment) => {
    const start = parseHHMM(segment.start);
    let end = parseHHMM(segment.end);
    if (end <= start) end += 24 * 60;
    return total + (end - start);
  }, 0);
}

/** Agrupa batidas em intervalos de trabalho alternando entrada/saída. */
export function pairPunches(punches: Punch[]): {
  intervals: Array<{ start: EpochMs; end: EpochMs }>;
  dangling: Punch | null;
} {
  const valid = punches
    .filter((p) => p.status !== 'cancelled')
    .slice()
    .sort((a, b) => a.at - b.at);
  const intervals: Array<{ start: EpochMs; end: EpochMs }> = [];
  let open: Punch | null = null;
  for (const punch of valid) {
    if (!open) {
      open = punch;
    } else if (punch.at > open.at) {
      intervals.push({ start: open.at, end: punch.at });
      open = null;
    }
  }
  return { intervals, dangling: open };
}

function elapsedExpectedMinutes(
  schedule: Schedule,
  date: ISODate,
  isHoliday: boolean,
  nowMs: number,
): number {
  if (isHoliday || !isScheduledWorkday(schedule, date)) return 0;
  const dayStart = fromDateKey(date).getTime();
  return segmentsForDay(schedule, date).reduce(
    (total, segment) => total + overlapMinutes(segment.start, segment.end, dayStart, nowMs),
    0,
  );
}

function computeOneDay(
  input: DayCalcInput,
  toleranceMinutes: number,
  allIntervals: Array<{ start: EpochMs; end: EpochMs }>,
  dangling: EpochMs | null,
  today: ISODate,
  nowMs: number,
): DaySummary {
  const { employeeId, date, schedule, isHoliday } = input;
  const expected = expectedMinutesForDay(schedule, date, isHoliday);
  const isFuture = date > today;
  const isToday = date === today;

  if (isFuture) {
    return {
      date,
      employeeId,
      isFuture: true,
      isToday: false,
      expectedMinutes: Math.round(expected),
      expectedSoFarMinutes: 0,
      workedMinutes: 0,
      overtimeMinutes: 0,
      deficitMinutes: 0,
      nightMinutes: 0,
      nightPayableMinutes: 0,
      balanceMinutes: 0,
      missingPunches: 0,
      isHoliday,
      isWorkingDay: expected > 0,
      intervals: [],
    };
  }

  // Atribui cada intervalo ao dia em que começou (turnos noturnos contam no dia de início).
  const own = allIntervals.filter((interval) => toDateKey(new Date(interval.start)) === date);
  const worked = own.reduce((total, interval) => total + (interval.end - interval.start) / MS_MINUTE, 0);

  const night = own.reduce(
    (total, interval) => total + nightMinutesBetween(interval.start, interval.end),
    0,
  );

  const expectedSoFar = isToday
    ? Math.min(expected, elapsedExpectedMinutes(schedule, date, isHoliday, nowMs))
    : expected;
  const tolerance = Math.max(0, toleranceMinutes);
  const diff = worked - expectedSoFar;
  const overtime = diff > tolerance ? diff : 0;
  const deficit = -diff > tolerance ? -diff : 0;

  return {
    date,
    employeeId,
    isFuture: false,
    isToday,
    expectedMinutes: Math.round(expected),
    expectedSoFarMinutes: Math.round(expectedSoFar),
    workedMinutes: Math.round(worked),
    overtimeMinutes: Math.round(overtime),
    deficitMinutes: Math.round(deficit),
    nightMinutes: Math.round(night),
    nightPayableMinutes: Math.round(nightPayableMinutes(night)),
    balanceMinutes: Math.round(diff),
    missingPunches: dangling !== null && toDateKey(new Date(dangling)) === date ? 1 : 0,
    isHoliday,
    isWorkingDay: expected > 0,
    intervals: own,
  };
}

export function computeDays(params: {
  employeeId: string;
  punches: Punch[];
  schedule: Schedule;
  start: ISODate;
  end: ISODate;
  holidays?: Array<Pick<Holiday, 'date'> | string>;
  /** Data de referência para marcar dias futuros. Padrão: hoje. */
  today?: ISODate;
  /** Instante de referência para a jornada parcial de hoje. Padrão: agora. */
  now?: EpochMs;
}): DaySummary[] {
  const { employeeId, punches, schedule, start, end } = params;
  const today = params.today ?? toDateKey(new Date());
  const nowMs = params.now ?? Date.now();
  const holidaySet = new Set(
    (params.holidays ?? []).map((holiday) => (typeof holiday === 'string' ? holiday : holiday.date)),
  );
  const { intervals, dangling } = pairPunches(punches);
  const result: DaySummary[] = [];
  let cursor = start;
  while (cursor <= end) {
    // Turnos que atravessam a meia-noite são atribuídos ao dia de início do intervalo.
    result.push(
      computeOneDay(
        {
          employeeId,
          date: cursor,
          punches: [],
          schedule,
          isHoliday: holidaySet.has(cursor),
        },
        schedule.toleranceMinutes,
        intervals,
        dangling ? dangling.at : null,
        today,
        nowMs,
      ),
    );
    cursor = addDays(cursor, 1);
  }
  return result;
}

export function computeMonth(params: {
  employeeId: string;
  month: string; // YYYY-MM
  punches: Punch[];
  schedule: Schedule;
  holidays?: Array<Pick<Holiday, 'date'> | string>;
  /** Data de referência para não contabilizar dias futuros. Padrão: hoje. */
  today?: ISODate;
  now?: EpochMs;
}): MonthSummary {
  const days = daysInMonth(params.month);
  const first = days[0] ?? `${params.month}-01`;
  const last = days[days.length - 1] ?? first;
  const summaries = computeDays({
    employeeId: params.employeeId,
    punches: params.punches,
    schedule: params.schedule,
    start: first,
    end: last,
    holidays: params.holidays ?? [],
    today: params.today,
    now: params.now,
  });
  const totals = summaries.reduce(
    (acc, day) => ({
      expectedMinutes: acc.expectedMinutes + (day.isFuture ? 0 : day.expectedSoFarMinutes),
      workedMinutes: acc.workedMinutes + day.workedMinutes,
      overtimeMinutes: acc.overtimeMinutes + day.overtimeMinutes,
      deficitMinutes: acc.deficitMinutes + day.deficitMinutes,
      nightMinutes: acc.nightMinutes + day.nightMinutes,
      nightPayableMinutes: acc.nightPayableMinutes + day.nightPayableMinutes,
      balanceMinutes: acc.balanceMinutes + day.balanceMinutes,
    }),
    {
      expectedMinutes: 0,
      workedMinutes: 0,
      overtimeMinutes: 0,
      deficitMinutes: 0,
      nightMinutes: 0,
      nightPayableMinutes: 0,
      balanceMinutes: 0,
    },
  );
  return { employeeId: params.employeeId, month: params.month, days: summaries, totals };
}

/**
 * Banco de horas: acumula o saldo do mês e aplica vencimento.
 * Regra padrão: saldo positivo expira após `expiryMonths` meses; saldo negativo é compensado.
 */
export function bankHoursBalance(
  entries: Array<{ month: string; balanceMinutes: number }>,
  expiryMonths = 6,
  referenceMonth?: string,
): number {
  const ref = referenceMonth ?? new Date().toISOString().slice(0, 7);
  const [ry, rm] = ref.split('-').map(Number);
  const refIndex = (ry ?? 1970) * 12 + (rm ?? 1);
  return entries.reduce((total, entry) => {
    const [y, m] = entry.month.split('-').map(Number);
    const index = (y ?? 1970) * 12 + (m ?? 1);
    const expired = refIndex - index > expiryMonths;
    return total + (expired && entry.balanceMinutes > 0 ? 0 : entry.balanceMinutes);
  }, 0);
}
