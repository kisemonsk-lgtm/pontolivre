import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { computeDays, computeMonth, expectedMinutesForDay, isScheduledWorkday } from './calc';
import type { Punch, Schedule } from './types';
import { fromDateKey, humanTime } from './time';

const schedule: Schedule = {
  id: 's1',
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
  createdAt: 0,
  updatedAt: 0,
};

function at(date: string, time: string): number {
  const [h, m] = time.split(':').map(Number);
  const d = fromDateKey(date);
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d.getTime();
}

function punch(date: string, time: string, index: number): Punch {
  const timestamp = at(date, time);
  return {
    id: `p${index}`,
    employeeId: 'e1',
    at: timestamp,
    method: 'name',
    origin: 'employee',
    status: 'valid',
    hash: 'h',
    prevHash: 'p',
    createdAt: timestamp,
  };
}

const week = '2025-03-10'; // segunda-feira

describe('motor de cálculo', () => {
  it('calcula um dia normal de 8h com almoço', () => {
    const punches = [
      punch(week, '08:00', 1),
      punch(week, '12:00', 2),
      punch(week, '13:00', 3),
      punch(week, '17:00', 4),
    ];
    const [day] = computeDays({
      employeeId: 'e1',
      punches,
      schedule,
      start: week,
      end: week,
    });
    expect(day?.expectedMinutes).toBe(480);
    expect(day?.workedMinutes).toBe(480);
    expect(day?.overtimeMinutes).toBe(0);
    expect(day?.deficitMinutes).toBe(0);
    expect(day?.balanceMinutes).toBe(0);
  });

  it('calcula hora extra acima da tolerância', () => {
    const punches = [
      punch(week, '08:00', 1),
      punch(week, '12:00', 2),
      punch(week, '13:00', 3),
      punch(week, '18:00', 4),
    ];
    const [day] = computeDays({ employeeId: 'e1', punches, schedule, start: week, end: week });
    expect(day?.workedMinutes).toBe(540);
    expect(day?.overtimeMinutes).toBe(60);
    expect(day?.deficitMinutes).toBe(0);
  });

  it('ignora variação dentro da tolerância', () => {
    const punches = [
      punch(week, '08:03', 1),
      punch(week, '12:00', 2),
      punch(week, '13:00', 3),
      punch(week, '17:02', 4),
    ];
    const [day] = computeDays({ employeeId: 'e1', punches, schedule, start: week, end: week });
    expect(day?.overtimeMinutes).toBe(0);
    expect(day?.deficitMinutes).toBe(0);
    expect(day?.balanceMinutes).toBe(-1);
  });

  it('calcula atraso e falta de batida', () => {
    const punches = [punch(week, '09:00', 1), punch(week, '12:00', 2), punch(week, '13:00', 3)];
    const [day] = computeDays({ employeeId: 'e1', punches, schedule, start: week, end: week });
    expect(day?.workedMinutes).toBe(180);
    expect(day?.deficitMinutes).toBe(300);
    expect(day?.missingPunches).toBe(1);
  });

  it('trata feriado como dia sem jornada esperada e conta tudo como extra', () => {
    const punches = [
      punch(week, '08:00', 1),
      punch(week, '12:00', 2),
      punch(week, '13:00', 3),
      punch(week, '17:00', 4),
    ];
    const [day] = computeDays({
      employeeId: 'e1',
      punches,
      schedule,
      start: week,
      end: week,
      holidays: [week],
    });
    expect(day?.isHoliday).toBe(true);
    expect(day?.expectedMinutes).toBe(0);
    expect(day?.overtimeMinutes).toBe(480);
  });

  it('atribui turno noturno ao dia de início e calcula adicional noturno', () => {
    const night: Schedule = {
      ...schedule,
      name: 'Noturno',
      segments: [{ start: '22:00', end: '06:00' }],
      toleranceMinutes: 0,
    };
    const punches = [punch(week, '22:00', 1), punch('2025-03-11', '06:00', 2)];
    const days = computeDays({
      employeeId: 'e1',
      punches,
      schedule: night,
      start: week,
      end: '2025-03-11',
    });
    expect(days[0]?.workedMinutes).toBe(480);
    expect(days[0]?.nightMinutes).toBe(420);
    expect(days[0]?.nightPayableMinutes).toBe(480);
    expect(days[0]?.overtimeMinutes).toBe(0);
    expect(days[1]?.workedMinutes).toBe(0);
  });

  it('respeita o ciclo 12x36 ancorado', () => {
    const cycle: Schedule = {
      ...schedule,
      kind: '12x36',
      anchorDate: '2025-03-10',
      segments: [{ start: '07:00', end: '19:00' }],
      weekdays: [],
      toleranceMinutes: 0,
    };
    expect(isScheduledWorkday(cycle, '2025-03-10')).toBe(true);
    expect(isScheduledWorkday(cycle, '2025-03-11')).toBe(false);
    expect(isScheduledWorkday(cycle, '2025-03-12')).toBe(true);
    expect(expectedMinutesForDay(cycle, '2025-03-10', false)).toBe(720);
    expect(expectedMinutesForDay(cycle, '2025-03-11', false)).toBe(0);
  });

  it('consolida o mês e o banco de horas', () => {    const punches = [
      punch(week, '08:00', 1),
      punch(week, '12:00', 2),
      punch(week, '13:00', 3),
      punch(week, '18:00', 4),
    ];
    const month = computeMonth({
      employeeId: 'e1',
      month: '2025-03',
      punches,
      schedule,
      holidays: [],
    });
    expect(month.days).toHaveLength(31);
    expect(month.totals.workedMinutes).toBe(540);
    expect(month.totals.overtimeMinutes).toBe(60);
    expect(humanTime(at(week, '08:00'))).toMatch(/08:00/);
  });

  it('marca dias futuros sem déficit e calcula a jornada parcial de hoje', () => {
    const punches = [punch(week, '08:00', 1), punch(week, '10:00', 2)];
    const now = at(week, '10:00');
    const [today] = computeDays({
      employeeId: 'e1',
      punches,
      schedule,
      start: week,
      end: week,
      today: week,
      now,
    });
    expect(today?.isToday).toBe(true);
    expect(today?.expectedMinutes).toBe(480);
    expect(today?.expectedSoFarMinutes).toBe(120);
    expect(today?.workedMinutes).toBe(120);
    expect(today?.deficitMinutes).toBe(0);
    expect(today?.balanceMinutes).toBe(0);

    const [future] = computeDays({
      employeeId: 'e1',
      punches: [],
      schedule,
      start: '2025-03-11',
      end: '2025-03-11',
      today: week,
    });
    expect(future?.isFuture).toBe(true);
    expect(future?.deficitMinutes).toBe(0);
    expect(future?.balanceMinutes).toBe(0);
  });

  it('considera jornada prevista em escala flexível', () => {
    const flexible: Schedule = { ...schedule, kind: 'flexible', toleranceMinutes: 0 };
    expect(expectedMinutesForDay(flexible, week, false)).toBe(480);
  });
});

describe('propriedades do motor', () => {
  it('nunca produz horas negativas nem extra e falta simultâneas', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.integer({ min: 0, max: 9 }).map((hour) => {
            const d = fromDateKey(week);
            d.setHours(8 + hour, 0, 0, 0);
            return d.getTime();
          }),
          { minLength: 0, maxLength: 6 },
        ),
        (times) => {
          const unique = [...new Set(times)].sort((a, b) => a - b);
          const punches: Punch[] = unique.map((timestamp, index) => ({
            id: `x${index}`,
            employeeId: 'e1',
            at: timestamp,
            method: 'name',
            origin: 'employee',
            status: 'valid',
            hash: 'h',
            prevHash: 'p',
            createdAt: timestamp,
          }));
          const [day] = computeDays({
            employeeId: 'e1',
            punches,
            schedule,
            start: week,
            end: week,
          });
          if (!day) return false;
          return (
            day.workedMinutes >= 0 &&
            day.overtimeMinutes >= 0 &&
            day.deficitMinutes >= 0 &&
            !(day.overtimeMinutes > 0 && day.deficitMinutes > 0)
          );
        },
      ),
      { numRuns: 200 },
    );
  });
});
