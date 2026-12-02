import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Clock3, MoonStar, TrendingDown, TrendingUp } from 'lucide-react';
import type { DaySummary, Holiday, Punch, Schedule } from '@pontolivre/shared';
import { computeMonth, formatMinutes, formatMinutesLong, humanTime, toDateKey } from '@pontolivre/shared';
import { Badge, EmptyState } from './ui';
import { useHolidays, useMonthPunches, useSchedules } from '../hooks/useData';

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(year ?? 2000, (monthNumber ?? 1) - 1, 1);
  const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(year ?? 2000, (monthNumber ?? 1) - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function MonthNav({
  month,
  onChange,
  label,
}: {
  month: string;
  onChange: (month: string) => void;
  label?: string;
}) {
  return (
    <div className="row" style={{ gap: 10 }}>
      {label && <span className="small subtle">{label}</span>}
      <div className="month-nav">
        <button type="button" onClick={() => onChange(shiftMonth(month, -1))} aria-label="Mês anterior">
          <ChevronLeft size={16} />
        </button>
        <span aria-live="polite">{monthLabel(month)}</span>
        <button type="button" onClick={() => onChange(shiftMonth(month, 1))} aria-label="Próximo mês">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

function dayLabel(date: string): { day: string; weekday: string } {
  const parsed = new Date(`${date}T12:00:00`);
  return {
    day: String(parsed.getDate()).padStart(2, '0'),
    weekday: parsed.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
  };
}

export function dayBadge(day: DaySummary): { label: string; variant: 'solid' | 'dashed' | 'muted' | 'default' } {
  if (day.isFuture) return { label: 'Previsto', variant: 'muted' };
  if (day.isToday) return { label: 'Em andamento', variant: 'dashed' };
  if (day.isHoliday) return { label: 'Feriado', variant: 'muted' };
  if (day.missingPunches > 0) return { label: 'Batida pendente', variant: 'dashed' };
  if (!day.isWorkingDay && day.workedMinutes === 0) return { label: 'Folga', variant: 'muted' };
  if (day.overtimeMinutes > 0) return { label: 'Hora extra', variant: 'solid' };
  if (day.deficitMinutes > 0) return { label: 'Atraso', variant: 'dashed' };
  if (day.workedMinutes > 0) return { label: 'Normal', variant: 'default' };
  return { label: 'Sem registro', variant: 'muted' };
}

export function DayTimeline({ day }: { day: DaySummary }) {
  return (
    <div className="day-track" aria-hidden="true">
      {day.intervals.map((interval) => {
        const start = new Date(interval.start);
        const end = new Date(interval.end);
        const startMinutes = start.getHours() * 60 + start.getMinutes();
        const endMinutes = startMinutes + (interval.end - interval.start) / 60000;
        const left = Math.max(0, (startMinutes / 1440) * 100);
        const width = Math.max(0.6, ((Math.min(endMinutes, 1440) - startMinutes) / 1440) * 100);
        return <span key={interval.start} style={{ left: `${left}%`, width: `${width}%` }} />;
      })}
      <i style={{ left: '33.33%' }} />
      <i style={{ left: '66.66%' }} />
    </div>
  );
}

export function SummaryStats({
  totals,
}: {
  totals: {
    expectedMinutes: number;
    workedMinutes: number;
    overtimeMinutes: number;
    deficitMinutes: number;
    balanceMinutes: number;
    nightPayableMinutes: number;
  };
}) {
  return (
    <div className="grid-4">
      <div className="stat">
        <span className="stat-label">Jornada prevista</span>
        <span className="stat-value">{formatMinutes(totals.expectedMinutes)}</span>
        <span className="stat-delta">
          <Clock3 size={12} aria-hidden="true" /> horas do mês
        </span>
      </div>
      <div className="stat">
        <span className="stat-label">Trabalhado</span>
        <span className="stat-value">{formatMinutes(totals.workedMinutes)}</span>
        <span className="stat-delta">
          {totals.nightPayableMinutes > 0 ? (
            <>
              <MoonStar size={12} aria-hidden="true" /> noturno {formatMinutes(totals.nightPayableMinutes)}
            </>
          ) : (
            'inclui intervalos'
          )}
        </span>
      </div>
      <div className="stat">
        <span className="stat-label">Extras</span>
        <span className="stat-value">{formatMinutes(totals.overtimeMinutes)}</span>
        <span className="stat-delta">
          <TrendingUp size={12} aria-hidden="true" /> acima da tolerância
        </span>
      </div>
      <div className="stat">
        <span className="stat-label">Saldo do mês</span>
        <span className="stat-value">{formatMinutes(totals.balanceMinutes)}</span>
        <span className="stat-delta">
          {totals.balanceMinutes >= 0 ? (
            <TrendingUp size={12} aria-hidden="true" />
          ) : (
            <TrendingDown size={12} aria-hidden="true" />
          )}
          {formatMinutesLong(Math.abs(totals.balanceMinutes))}
        </span>
      </div>
    </div>
  );
}

export interface MirrorData {
  month: ReturnType<typeof computeMonth>;
  punches: Punch[];
  punchesByDay: Map<string, Punch[]>;
  schedule: Schedule | undefined;
  holidays: Holiday[];
  isLoading: boolean;
}

export function useMirror(employeeId: string | undefined, scheduleId: string | undefined, month: string): MirrorData {
  const { data: punches = [], isLoading: punchesLoading } = useMonthPunches(employeeId, month);
  const { data: schedules = [], isLoading: schedulesLoading } = useSchedules();
  const { data: holidays = [], isLoading: holidaysLoading } = useHolidays();
  const schedule = schedules.find((item) => item.id === scheduleId) ?? schedules[0];

  const monthData = useMemo(() => {
    if (!employeeId || !schedule) {
      return {
        employeeId: employeeId ?? '',
        month,
        days: [],
        totals: {
          expectedMinutes: 0,
          workedMinutes: 0,
          overtimeMinutes: 0,
          deficitMinutes: 0,
          nightMinutes: 0,
          nightPayableMinutes: 0,
          balanceMinutes: 0,
        },
      };
    }
    return computeMonth({
      employeeId,
      month,
      punches,
      schedule,
      holidays,
      today: toDateKey(new Date()),
    });
  }, [employeeId, month, punches, schedule, holidays]);

  const punchesByDay = useMemo(() => {
    const map = new Map<string, Punch[]>();
    for (const punch of punches) {
      if (punch.status === 'cancelled') continue;
      const date = new Date(punch.at);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const list = map.get(key) ?? [];
      list.push(punch);
      map.set(key, list);
    }
    return map;
  }, [punches]);

  return {
    month: monthData,
    punches,
    punchesByDay,
    schedule,
    holidays,
    isLoading: punchesLoading || schedulesLoading || holidaysLoading,
  };
}

export function MirrorTable({ data }: { data: MirrorData }) {
  if (data.isLoading) {
    return (
      <div className="stack">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="skeleton" style={{ height: 52 }} />
        ))}
      </div>
    );
  }
  if (!data.month.days.length) {
    return <EmptyState title="Sem dados" description="Escolha um funcionário para ver o espelho." />;
  }
  return (
    <div className="table-wrap">
      <table className="table table-compact mirror-table">
        <thead>
          <tr>
            <th scope="col">Dia</th>
            <th scope="col">Batidas</th>
            <th scope="col">Linha do dia</th>
            <th scope="col" className="num">
              Previsto
            </th>
            <th scope="col" className="num">
              Trabalhado
            </th>
            <th scope="col" className="num">
              Saldo
            </th>
            <th scope="col">Situação</th>
          </tr>
        </thead>
        <tbody>
          {data.month.days.map((day) => {
            const punches = data.punchesByDay.get(day.date) ?? [];
            const badge = dayBadge(day);
            const { day: dayNumber, weekday } = dayLabel(day.date);
            return (
              <tr key={day.date} data-weekend={!day.isWorkingDay} data-future={day.isFuture}>
                <td>
                  <div className="mirror-day">
                    <strong>{dayNumber}</strong>
                    <span>{weekday}</span>
                  </div>
                </td>
                <td>
                  <div className="punch-chips">
                    {punches.length === 0 && <span className="tiny subtle">—</span>}
                    {punches.map((punch) => (
                      <span
                        key={punch.id}
                        className="punch-chip"
                        data-pending={punch.status === 'pending_review'}
                        title={punch.status === 'pending_review' ? 'Aguardando validação do RH' : undefined}
                      >
                        {humanTime(punch.at)}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="mirror-track-cell">
                  <DayTimeline day={day} />
                </td>
                <td className="num">{formatMinutes(day.expectedMinutes)}</td>
                <td className="num">{formatMinutes(day.workedMinutes)}</td>
                <td className="num" data-negative={day.balanceMinutes < 0}>
                  {formatMinutes(day.balanceMinutes)}
                </td>
                <td>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
