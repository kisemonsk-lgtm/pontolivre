import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download, FileDown, FileText, Lightbulb, TrendingDown, TrendingUp } from 'lucide-react';
import { computeMonth, formatMinutes, monthKey, toDateKey } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';
import { MonthNav } from '../../components/mirror';
import {
  useEmployees,
  useHolidays,
  useRangePunches,
  useSchedules,
} from '../../hooks/useData';
import { exportCsv, exportPdf, exportXlsx } from '../../lib/export';

export function ReportsPage() {
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const { data: employees = [], isLoading: employeesLoading } = useEmployees();
  const { data: schedules = [] } = useSchedules();
  const { data: holidays = [] } = useHolidays();
  const { data: punches = [], isLoading: punchesLoading } = useRangePunches(month);

  const rows = useMemo(() => {
    return employees
      .filter((employee) => employee.status !== 'inactive')
      .map((employee) => {
        const schedule = schedules.find((item) => item.id === employee.scheduleId);
        if (!schedule) return null;
        const own = punches.filter((punch) => punch.employeeId === employee.id);
        const summary = computeMonth({
          employeeId: employee.id,
          month,
          punches: own,
          schedule,
          holidays,
          today: toDateKey(new Date()),
        });
        const absentDays = summary.days.filter(
          (day) => !day.isFuture && !day.isToday && day.isWorkingDay && day.workedMinutes === 0,
        ).length;
        return {
          employee,
          summary,
          absentDays,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => b.summary.totals.balanceMinutes - a.summary.totals.balanceMinutes);
  }, [employees, schedules, punches, holidays, month]);

  const totals = rows.reduce(
    (acc, row) => ({
      expected: acc.expected + row.summary.totals.expectedMinutes,
      worked: acc.worked + row.summary.totals.workedMinutes,
      overtime: acc.overtime + row.summary.totals.overtimeMinutes,
      deficit: acc.deficit + row.summary.totals.deficitMinutes,
      balance: acc.balance + row.summary.totals.balanceMinutes,
    }),
    { expected: 0, worked: 0, overtime: 0, deficit: 0, balance: 0 },
  );

  const daily = useMemo(() => {
    const first = rows[0]?.summary.days.filter((day) => !day.isFuture);
    if (!first) return [];
    return first.map((day) => {
      let worked = 0;
      let expected = 0;
      for (const row of rows) {
        const entry = row.summary.days.find((item) => item.date === day.date);
        worked += entry?.workedMinutes ?? 0;
        expected += entry?.expectedMinutes ?? 0;
      }
      return {
        dia: day.date.slice(8),
        trabalhado: Math.round((worked / 60) * 10) / 10,
        previsto: Math.round((expected / 60) * 10) / 10,
      };
    });
  }, [rows]);

  const chartData = rows.slice(0, 8).map((row) => ({
    nome: row.employee.name.split(' ')[0],
    extras: Math.round((row.summary.totals.overtimeMinutes / 60) * 10) / 10,
    faltas: Math.round((row.summary.totals.deficitMinutes / 60) * 10) / 10,
  }));

  const insights = useMemo(() => {
    const list: string[] = [];
    const topOvertime = rows[0]
      ? [...rows].sort((a, b) => b.summary.totals.overtimeMinutes - a.summary.totals.overtimeMinutes)[0]
      : undefined;
    if (topOvertime && topOvertime.summary.totals.overtimeMinutes > 0) {
      list.push(
        `${topOvertime.employee.name} concentra ${formatMinutes(topOvertime.summary.totals.overtimeMinutes)} de horas extras no mês.`,
      );
    }
    const topAbsence = [...rows].sort((a, b) => b.absentDays - a.absentDays)[0];
    if (topAbsence && topAbsence.absentDays > 0) {
      list.push(
        `${topAbsence.employee.name} tem ${topAbsence.absentDays} dia(s) sem registro em dias úteis — verifique justificativas pendentes.`,
      );
    }
    if (totals.expected > 0) {
      const rate = Math.round((totals.worked / totals.expected) * 100);
      list.push(`Cobertura de jornada em ${rate}% no mês (trabalhado ÷ previsto).`);
    }
    if (totals.balance < 0) {
      list.push(`Banco de horas consolidado negativo em ${formatMinutes(Math.abs(totals.balance))}. Avalie compensações.`);
    } else if (totals.balance > 0) {
      list.push(`Banco de horas positivo em ${formatMinutes(totals.balance)}; verifique vencimentos.`);
    }
    if (list.length === 0) list.push('Sem anomalias relevantes neste mês.');
    return list;
  }, [rows, totals]);

  const headers = ['Funcionário', 'Departamento', 'Previsto', 'Trabalhado', 'Extras', 'Déficit', 'Saldo'];
  const exportRows = rows.map((row) => [
    row.employee.name,
    row.employee.department,
    formatMinutes(row.summary.totals.expectedMinutes),
    formatMinutes(row.summary.totals.workedMinutes),
    formatMinutes(row.summary.totals.overtimeMinutes),
    formatMinutes(row.summary.totals.deficitMinutes),
    formatMinutes(row.summary.totals.balanceMinutes),
  ]);

  const loading = employeesLoading || punchesLoading;

  return (
    <>
      <PageTitle
        title="Relatórios e indicadores"
        description="Consolidação mensal calculada pelo mesmo motor do espelho de ponto."
        actions={
          <>
            <MonthNav month={month} onChange={setMonth} />
            <Button
              variant="secondary"
              onClick={() => exportCsv(`relatorio-${month}.csv`, headers, exportRows)}
              disabled={rows.length === 0}
            >
              <Download size={16} /> CSV
            </Button>
            <Button
              variant="secondary"
              onClick={() => void exportXlsx(`relatorio-${month}.xlsx`, 'Resumo', headers, exportRows)}
              disabled={rows.length === 0}
            >
              <FileDown size={16} /> XLSX
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                void exportPdf({
                  filename: `relatorio-${month}.pdf`,
                  title: 'Relatório consolidado de ponto',
                  subtitle: `Competência ${month}`,
                  headers,
                  rows: exportRows,
                  summary: [
                    ['Funcionários', String(rows.length)],
                    ['Jornada prevista', formatMinutes(totals.expected)],
                    ['Horas trabalhadas', formatMinutes(totals.worked)],
                    ['Horas extras', formatMinutes(totals.overtime)],
                  ],
                })
              }
              disabled={rows.length === 0}
            >
              <FileText size={16} /> PDF
            </Button>
          </>
        }
      />

      {loading ? (
        <div className="grid-4">
          <Skeleton height={120} />
          <Skeleton height={120} />
          <Skeleton height={120} />
          <Skeleton height={120} />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<BarChart3 size={24} />}
          title="Sem dados para o mês"
          description="Cadastre funcionários e jornadas para gerar indicadores."
        />
      ) : (
        <>
          <div className="grid-4">
            <div className="stat">
              <span className="stat-label">Horas trabalhadas</span>
              <span className="stat-value">{Math.floor(totals.worked / 60)}h</span>
              <span className="stat-delta"><TrendingUp size={12} /> {formatMinutes(totals.worked)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Horas extras</span>
              <span className="stat-value">{Math.floor(totals.overtime / 60)}h</span>
              <span className="stat-delta">{formatMinutes(totals.overtime)} no mês</span>
            </div>
            <div className="stat">
              <span className="stat-label">Déficit</span>
              <span className="stat-value">{Math.floor(totals.deficit / 60)}h</span>
              <span className="stat-delta"><TrendingDown size={12} /> {formatMinutes(totals.deficit)}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Saldo consolidado</span>
              <span className="stat-value">{formatMinutes(totals.balance)}</span>
              <span className="stat-delta">{rows.length} funcionários ativos</span>
            </div>
          </div>

          <div className="dashboard-grid" style={{ marginTop: 16 }}>
            <Card>
              <div className="card-header">
                <div>
                  <h2 className="card-title">Evolução diária</h2>
                  <p className="card-subtitle">Horas trabalhadas x previstas</p>
                </div>
                <Badge variant="muted">grayscale</Badge>
              </div>
              <div style={{ height: 230 }} aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={daily} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-3)" strokeWidth="1.2" />
                      </pattern>
                    </defs>
                    <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="dia" tick={{ fill: 'var(--text-subtle)', fontSize: 10 }} axisLine={false} tickLine={false} interval={4} />
                    <YAxis tick={{ fill: 'var(--text-subtle)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <ChartTooltip
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        fontSize: 12,
                        color: 'var(--text)',
                      }}
                    />
                    <Area type="monotone" dataKey="previsto" stroke="var(--chart-3)" strokeDasharray="4 4" fill="url(#hatch)" strokeWidth={1.4} />
                    <Area type="monotone" dataKey="trabalhado" stroke="var(--chart-1)" fill="var(--chart-4)" fillOpacity={0.25} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <div className="card-header">
                <div>
                  <h2 className="card-title">Extras por pessoa</h2>
                  <p className="card-subtitle">Top 8 — horas no mês</p>
                </div>
              </div>
              <div style={{ height: 230 }} aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="nome" tick={{ fill: 'var(--text-subtle)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-subtle)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <ChartTooltip
                      contentStyle={{
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        fontSize: 12,
                        color: 'var(--text)',
                      }}
                      cursor={{ fill: 'var(--bg-subtle)' }}
                    />
                    <Bar dataKey="extras" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="dashboard-grid" style={{ marginTop: 16 }}>
            <Card>
              <div className="card-header">
                <div>
                  <h2 className="card-title">Insights do mês</h2>
                  <p className="card-subtitle">Gerados por regras locais, sem serviços pagos</p>
                </div>
                <Badge variant="muted"><Lightbulb size={12} /> automático</Badge>
              </div>
              <ul className="insight-list">
                {insights.map((insight) => (
                  <li key={insight}>{insight}</li>
                ))}
              </ul>
            </Card>

            <Card>
              <div className="card-header">
                <div>
                  <h2 className="card-title">Absenteísmo</h2>
                  <p className="card-subtitle">Dias úteis sem registro</p>
                </div>
              </div>
              <ul className="compact-list">
                {rows.filter((row) => row.absentDays > 0).slice(0, 6).map((row) => (
                  <li key={row.employee.id}>
                    <Avatar name={row.employee.name} size="sm" />
                    <div className="grow">
                      <strong>{row.employee.name}</strong>
                      <span className="tiny subtle">{row.employee.department}</span>
                    </div>
                    <span className="small numeric">{row.absentDays} dia(s)</span>
                  </li>
                ))}
                {rows.every((row) => row.absentDays === 0) && (
                  <li className="small muted">Nenhum dia útil sem registro. Boa cobertura.</li>
                )}
              </ul>
            </Card>
          </div>

          <div className="table-wrap" style={{ marginTop: 16 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Funcionário</th>
                  <th>Departamento</th>
                  <th className="num">Previsto</th>
                  <th className="num">Trabalhado</th>
                  <th className="num">Extras</th>
                  <th className="num">Déficit</th>
                  <th className="num">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.employee.id}>
                    <td>
                      <div className="row" style={{ gap: 9 }}>
                        <Avatar name={row.employee.name} size="sm" />
                        <div>
                          <div className="cell-main">{row.employee.name}</div>
                          <div className="cell-sub">{row.employee.position}</div>
                        </div>
                      </div>
                    </td>
                    <td>{row.employee.department}</td>
                    <td className="num">{formatMinutes(row.summary.totals.expectedMinutes)}</td>
                    <td className="num">{formatMinutes(row.summary.totals.workedMinutes)}</td>
                    <td className="num">{formatMinutes(row.summary.totals.overtimeMinutes)}</td>
                    <td className="num">{formatMinutes(row.summary.totals.deficitMinutes)}</td>
                    <td className="num" data-negative={row.summary.totals.balanceMinutes < 0}>
                      {formatMinutes(row.summary.totals.balanceMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
