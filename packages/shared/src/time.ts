import type { EpochMs, ISODate } from './types';

export const MS_MINUTE = 60_000;
export const MS_HOUR = 3_600_000;
export const MS_DAY = 86_400_000;

export function pad2(value: number): string {
  return String(Math.trunc(Math.abs(value))).padStart(2, '0');
}

/** Converte "HH:MM" em minutos desde a meia-noite. Aceita "24:00". */
export function parseHHMM(value: string): number {
  const [h, m] = value.split(':').map(Number);
  if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function toHHMM(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

/** Formata minutos como "HH:MM", permitindo sinal negativo. */
export function formatMinutes(minutes: number): string {
  const sign = minutes < 0 ? '-' : '';
  return `${sign}${toHHMM(Math.abs(minutes))}`;
}

export function formatMinutesLong(minutes: number): string {
  const sign = minutes < 0 ? '-' : '';
  const abs = Math.abs(Math.round(minutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${h}h ${pad2(m)}min`;
}

/** Data local no formato YYYY-MM-DD. */
export function toDateKey(date: Date): ISODate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function fromDateKey(key: ISODate): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(key: ISODate, days: number): ISODate {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function monthRange(month: string): { start: ISODate; end: ISODate } {
  const [y, m] = month.split('-').map(Number);
  const start = new Date(y ?? 1970, (m ?? 1) - 1, 1);
  const end = new Date(y ?? 1970, m ?? 1, 0);
  return { start: toDateKey(start), end: toDateKey(end) };
}

export function daysInMonth(month: string): ISODate[] {
  const { start, end } = monthRange(month);
  const out: ISODate[] = [];
  let cursor = start;
  while (cursor <= end) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

export function startOfDay(key: ISODate): EpochMs {
  return fromDateKey(key).getTime();
}

export function endOfDay(key: ISODate): EpochMs {
  return startOfDay(key) + MS_DAY - 1;
}

export function weekdayOf(key: ISODate): number {
  return fromDateKey(key).getDay();
}

/** Sobreposição de dois intervalos em minutos (>= 0). */
export function overlapMinutes(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): number {
  const start = Math.max(aStart, bStart);
  const end = Math.min(aEnd, bEnd);
  return Math.max(0, (end - start) / MS_MINUTE);
}

/**
 * Minutos noturnos entre 22:00 e 05:00 no fuso local do navegador.
 * Percorre dias para cobrir turnos que atravessam a madrugada.
 */
export function nightMinutesBetween(startMs: number, endMs: number): number {
  if (endMs <= startMs) return 0;
  let total = 0;
  const first = new Date(startMs);
  first.setHours(0, 0, 0, 0);
  for (let dayOffset = -1; dayOffset <= Math.ceil((endMs - first.getTime()) / MS_DAY) + 1; dayOffset++) {
    const base = new Date(first);
    base.setDate(base.getDate() + dayOffset);
    const nightStart = new Date(base);
    nightStart.setHours(22, 0, 0, 0);
    const nightEnd = new Date(base);
    nightEnd.setDate(nightEnd.getDate() + 1);
    nightEnd.setHours(5, 0, 0, 0);
    total += overlapMinutes(startMs, endMs, nightStart.getTime(), nightEnd.getTime());
  }
  return total;
}

/** Hora noturna reduzida: 52min30s contam como 60min. */
export function nightPayableMinutes(nightMinutes: number): number {
  return (nightMinutes * 60) / 52.5;
}

export function humanDate(key: ISODate, locale = 'pt-BR'): string {
  return fromDateKey(key).toLocaleDateString(locale, { day: '2-digit', month: 'long', year: 'numeric' });
}

export function humanTime(ms: number, locale = 'pt-BR'): string {
  return new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

export function nowMonth(): string {
  return monthKey(new Date());
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
