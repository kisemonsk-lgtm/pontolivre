import { useMemo } from 'react';
import { Link } from '@tanstack/react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Users,
} from 'lucide-react';
import { computeDays, isScheduledWorkday, monthKey, toDateKey } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import { Avatar, Badge, Card, Skeleton, StatusBadge } from '../../components/ui';
import {
  useEmployees,
  useHolidays,
  useRequests,
  useSchedules,
  useTodayPunches,
} from '../../hooks/useData';
import { useAuth } from '../../auth/AuthProvider';

export function DashboardPage() {
  const { user } = useAuth();
  const { data: employees = [], isLoading } = useEmployees();
  const { data: schedules = [] } = useSchedules();
  const { data: holidays = [] } = useHolidays();
  const { data: requests = [] } = useRequests();
  const { punches, loading: punchesLoading } = useTodayPunches();

  const today = toDateKey(new Date());
  const active = employees.filter((employee) => employee.status === 'active');
  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees],
  );

  const present = useMemo(() => {
    const ids = new Set(
      punches.filter((punch) => punch.status !== 'cancelled').map((punch) => punch.employeeId),
    );
    return active.filter((employee) => ids.has(employee.id));
  }, [punches, active]);

  const pending = requests.filter((request) => request.status === 'pending');

  const workedToday = useMemo(() => {
    let total = 0;
    for (const employee of active) {
      const schedule = schedules.find((item) => item.id === employee.scheduleId);
      if (!schedule) continue;
      const own = punches.filter((punch) => punch.employeeId === employee.id);
      const [day] = computeDays({
        employeeId: employee.id,
        punches: own,
        schedule,
        start: today,
        end: today,
        holidays,
      });
      total += day?.workedMinutes ?? 0;
    }
    return total;
  }, [active, schedules, punches, today, holidays]);

  const absent = useMemo(() => {
    if (new Date().getHours() < 9) return [];
    const presentIds = new Set(present.map((employee) => employee.id));
    return active.filter((employee) => {
      if (presentIds.has(employee.id)) return false;
      const schedule = schedules.find((item) => item.id === employee.scheduleId);
      if (!schedule) return false;
      if (holidays.some((holiday) => holiday.date === today)) return false;
      return isScheduledWorkday(schedule, today);
    });
  }, [active, present, schedules, holidays, today]);

  const hourly = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, index) => ({
      hour: `${String(index).padStart(2, '0')}h`,
      registros: 0,
    }));
    for (const punch of punches) {
      const bucket = buckets[new Date(punch.at).getHours()];
      if (bucket) bucket.registros += 1;
    }
    return buckets;
  }, [punches]);

  const recent = punches
    .slice()
    .sort((a, b) => b.at - a.at)
    .slice(0, 7);

  return (
    <>
      <PageTitle
        title={`Olá, ${user?.name.split(' ')[0] ?? 'RH'}`}
        description={new Date().toLocaleDateString('pt-BR', {
          weekday: 'long',
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })}
        actions={
          <Link to="/rh/relatorios" className="btn btn-secondary">
            Relatórios <ArrowRight size={16} />
          </Link>
        }
      />

      {isLoading ? (
        <div className="grid-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} height={128} />
          ))}
        </div>
      ) : (
        <div className="grid-4">
          <div className="stat">
            <span className="stat-label">Equipe ativa</span>
            <span className="stat-value">{active.length}</span>
            <span className="stat-delta">
              <Users size={12} aria-hidden="true" /> {employees.length} cadastrados
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Presentes hoje</span>
            <span className="stat-value">{present.length}</span>
            <span className="stat-delta">
              <CheckCircle2 size={12} aria-hidden="true" />
              {active.length > 0 ? Math.round((present.length / active.length) * 100) : 0}% da
              equipe
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Horas registradas hoje</span>
            <span className="stat-value">
              {Math.floor(workedToday / 60)}
              <span style={{ fontSize: '0.5em', letterSpacing: 0 }}>
                h{String(workedToday % 60).padStart(2, '0')}
              </span>
            </span>
            <span className="stat-delta">
              <Clock3 size={12} aria-hidden="true" /> soma dos intervalos
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Solicitações pendentes</span>
            <span className="stat-value">{pending.length}</span>
            <span className="stat-delta">
              <ClipboardList size={12} aria-hidden="true" />
              <Link to="/rh/solicitacoes" style={{ textDecoration: 'underline' }}>
                revisar fila
              </Link>
            </span>
          </div>
        </div>
      )}

      <div className="dashboard-grid" style={{ marginTop: 'var(--space-5)' }}>
        <Card>
          <div className="card-header">
            <div>
              <h2 className="card-title">Batidas por hora</h2>
              <p className="card-subtitle">Distribuição dos registros de hoje</p>
            </div>
            <Badge variant="muted">ao vivo</Badge>
          </div>
          <div style={{ height: 220 }} aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={hourly}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                accessibilityLayer={false}
              >
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fill: 'var(--text-subtle)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={3}
                />
                <YAxis
                  tick={{ fill: 'var(--text-subtle)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <ChartTooltip
                  contentStyle={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    color: 'var(--text)',
                    fontSize: 12,
                  }}
                  cursor={{ fill: 'var(--bg-subtle)' }}
                />
                <Bar dataKey="registros" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="card-header">
            <div>
              <h2 className="card-title">Ao vivo</h2>
              <p className="card-subtitle">Últimas batidas registradas</p>
            </div>
            <span className="live-dot" role="status" aria-label="Atualizando em tempo real" />
          </div>
          {punchesLoading ? (
            <div className="stack-sm">
              <Skeleton height={42} />
              <Skeleton height={42} />
              <Skeleton height={42} />
            </div>
          ) : recent.length === 0 ? (
            <p className="small muted">Nenhuma batida hoje ainda.</p>
          ) : (
            <ul className="live-feed">
              {recent.map((punch) => {
                const employee = employeeById.get(punch.employeeId);
                return (
                  <li key={punch.id}>
                    <Avatar name={employee?.name ?? '?'} size="sm" />
                    <div className="grow">
                      <strong>{employee?.name ?? 'Funcionário'}</strong>
                      <span className="tiny subtle">
                        {punch.method === 'face'
                          ? 'reconhecimento facial'
                          : punch.method === 'name'
                            ? 'por nome'
                            : punch.method}
                      </span>
                    </div>
                    <span className="numeric small">
                      {new Date(punch.at).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="dashboard-grid" style={{ marginTop: 'var(--space-4)' }}>
        <Card>
          <div className="card-header">
            <div>
              <h2 className="card-title">Fila de solicitações</h2>
              <p className="card-subtitle">Pendentes de aprovação</p>
            </div>
            <Link to="/rh/solicitacoes" className="small">
              ver todas
            </Link>
          </div>
          {pending.length === 0 ? (
            <p className="small muted">Nada pendente. Bom trabalho.</p>
          ) : (
            <ul className="compact-list">
              {pending.slice(0, 4).map((request) => {
                const employee = employeeById.get(request.employeeId);
                return (
                  <li key={request.id}>
                    <Avatar name={employee?.name ?? '?'} size="sm" />
                    <div className="grow">
                      <strong>{employee?.name ?? 'Funcionário'}</strong>
                      <span className="tiny subtle">
                        {kindLabel(request.kind)} · ref.{' '}
                        {request.date.split('-').reverse().join('/')}
                      </span>
                    </div>
                    <StatusBadge status={request.status} labels={{ pending: 'Pendente' }} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <div className="card-header">
            <div>
              <h2 className="card-title">Alertas do dia</h2>
              <p className="card-subtitle">Regras locais, sem IA paga</p>
            </div>
            <Badge variant="muted">
              <AlertCircle size={12} /> {absent.length}
            </Badge>
          </div>
          {absent.length === 0 ? (
            <div className="row small muted" style={{ gap: 8 }}>
              <CalendarClock size={16} aria-hidden="true" />
              Nenhuma ausência identificada até agora.
            </div>
          ) : (
            <ul className="compact-list">
              {absent.slice(0, 5).map((employee) => (
                <li key={employee.id}>
                  <Avatar name={employee.name} size="sm" />
                  <div className="grow">
                    <strong>{employee.name}</strong>
                    <span className="tiny subtle">Sem registro hoje · {employee.position}</span>
                  </div>
                  <Link to="/rh/espelho" className="tiny" style={{ textDecoration: 'underline' }}>
                    ver espelho
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="tiny subtle" style={{ marginTop: 12 }}>
            Considera jornada prevista, feriados e horário local. Ausências justificadas aparecem na
            fila de solicitações.
          </p>
        </Card>
      </div>

      <p className="tiny subtle" style={{ marginTop: 'var(--space-5)' }}>
        Referência: {monthKey(new Date())} · dados atualizados automaticamente.
      </p>
    </>
  );
}

function kindLabel(kind: string): string {
  const labels: Record<string, string> = {
    justification: 'Justificativa',
    certificate: 'Atestado',
    forgot: 'Esquecimento',
    adjustment: 'Ajuste',
    vacation: 'Férias',
  };
  return labels[kind] ?? kind;
}
