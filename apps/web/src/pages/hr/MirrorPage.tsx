import { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  BadgeCheck,
  FileDown,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { formatMinutes, monthKey } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  NativeSelect,
  Skeleton,
  useToast,
} from '../../components/ui';
import { MirrorTable, MonthNav, SummaryStats, monthLabel, useMirror } from '../../components/mirror';
import { useAdapter } from '../../auth/AuthProvider';
import { useEmployees, useInvalidate, useSeals } from '../../hooks/useData';
import { computeChainHash, verifySeal } from '../../lib/integrity';
import { exportCsv, exportPdf } from '../../lib/export';

const statusLabel: Record<string, string> = {
  valid: 'válida',
  pending_review: 'pendente',
  cancelled: 'cancelada',
};

export function HrMirrorPage() {
  const { data: employees = [], isLoading } = useEmployees();
  const { data: seals = [] } = useSeals();
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  const { push } = useToast();
  const [employeeId, setEmployeeId] = useState('');
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [sealing, setSealing] = useState(false);

  const active = employees.filter((employee) => employee.status !== 'inactive');
  const selected = active.find((employee) => employee.id === employeeId) ?? active[0];
  const mirror = useMirror(selected?.id, selected?.scheduleId, month);
  const seal = seals.find((item) => item.month === month);

  useEffect(() => {
    if (!employeeId && active[0]) setEmployeeId(active[0].id);
  }, [active, employeeId]);

  const [verified, setVerified] = useState<boolean | null>(null);
  useEffect(() => {
    let activeFlag = true;
    if (!seal) {
      setVerified(null);
      return;
    }
    void verifySeal(mirror.punches, seal.hash).then((result) => {
      if (activeFlag) setVerified(result);
    });
    return () => {
      activeFlag = false;
    };
  }, [seal, mirror.punches]);

  const createSeal = async () => {
    if (!selected) return;
    setSealing(true);
    try {
      const hash = await computeChainHash(mirror.punches);
      await adapter.seals.create(month, hash, mirror.punches.length);
      await invalidate.all();
      push({
        title: `Mês ${monthLabel(month)} selado`,
        description: 'Qualquer alteração posterior nas batidas será detectada.',
      });
    } catch (cause) {
      push({ title: 'Não foi possível selar', description: cause instanceof Error ? cause.message : '' });
    } finally {
      setSealing(false);
    }
  };

  const exportCurrent = (format: 'csv' | 'pdf') => {
    if (!selected) return;
    const headers = ['Dia', 'Batidas', 'Previsto', 'Trabalhado', 'Extras', 'Saldo', 'Situação'];
    const rows = mirror.month.days.map((day) => {
      const punches = mirror.punchesByDay
        .get(day.date)
        ?.map((punch) => new Date(punch.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))
        .join(' ');
      return [
        day.date.split('-').reverse().join('/'),
        punches ?? '',
        formatMinutes(day.expectedMinutes),
        formatMinutes(day.workedMinutes),
        formatMinutes(day.overtimeMinutes),
        formatMinutes(day.balanceMinutes),
        day.isHoliday ? 'Feriado' : day.isWorkingDay ? 'Útil' : 'Folga',
      ];
    });
    if (format === 'csv') {
      exportCsv(`espelho-${selected.registration}-${month}.csv`, headers, rows);
    } else {
      void exportPdf({
        filename: `espelho-${selected.registration}-${month}.pdf`,
        title: `Espelho de ponto — ${monthLabel(month)}`,
        subtitle: `${selected.name} · matrícula ${selected.registration} · ${selected.department}`,
        headers,
        rows,
        summary: [
          ['Jornada prevista', formatMinutes(mirror.month.totals.expectedMinutes)],
          ['Horas trabalhadas', formatMinutes(mirror.month.totals.workedMinutes)],
          ['Horas extras', formatMinutes(mirror.month.totals.overtimeMinutes)],
          ['Saldo do mês', formatMinutes(mirror.month.totals.balanceMinutes)],
        ],
      });
    }
  };

  return (
    <>
      <PageTitle
        title="Espelho de ponto"
        description="Visão mensal por funcionário, com fechamento e verificação de integridade."
        actions={
          <>
            <Button variant="secondary" onClick={() => exportCurrent('csv')} disabled={!selected}>
              <FileDown size={16} /> CSV
            </Button>
            <Button variant="secondary" onClick={() => exportCurrent('pdf')} disabled={!selected}>
              <FileText size={16} /> PDF
            </Button>
            <Button onClick={() => void createSeal()} disabled={!selected || sealing || Boolean(seal)}>
              <Lock size={16} /> {sealing ? 'Selando…' : seal ? 'Mês selado' : 'Fechar mês'}
            </Button>
          </>
        }
      />

      <div className="row wrap" style={{ gap: 12, marginBottom: 16 }}>
        <NativeSelect
          aria-label="Funcionário"
          value={selected?.id ?? ''}
          onChange={(event) => setEmployeeId(event.target.value)}
          style={{ maxWidth: 360 }}
        >
          {active.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.name} · {employee.registration}
            </option>
          ))}
        </NativeSelect>
        <MonthNav month={month} onChange={setMonth} />
      </div>

      {selected && (
        <div className="row" style={{ marginBottom: 16, gap: 12 }}>
          <Avatar name={selected.name} size="md" />
          <div className="grow">
            <strong>{selected.name}</strong>
            <p className="tiny subtle">{selected.position} · {selected.department}</p>
          </div>
          <Link
            to="/rh/funcionarios/$employeeId"
            params={{ employeeId: selected.id }}
            className="btn btn-secondary btn-sm"
          >
            Abrir cadastro
          </Link>
        </div>
      )}

      {isLoading ? (
        <Skeleton height={360} />
      ) : !selected ? (
        <EmptyState title="Sem funcionários ativos" description="Cadastre uma pessoa para ver o espelho." />
      ) : (
        <>
          <SummaryStats totals={mirror.month.totals} />
          <div style={{ height: 16 }} />
          <Card flat style={{ marginBottom: 16 }}>
            <div className="row-between wrap" style={{ gap: 12 }}>
              <div className="row" style={{ gap: 10 }}>
                {seal ? (
                  verified === true ? (
                    <Badge variant="solid"><ShieldCheck size={12} /> selo íntegro</Badge>
                  ) : verified === false ? (
                    <Badge variant="dashed"><ShieldAlert size={12} /> adulteração detectada</Badge>
                  ) : (
                    <Badge variant="muted">verificando selo…</Badge>
                  )
                ) : (
                  <Badge variant="muted"><Lock size={12} /> sem selo</Badge>
                )}
                <span className="small muted">
                  {seal
                    ? `${seal.count} batidas seladas em ${new Date(seal.createdAt).toLocaleString('pt-BR')}`
                    : 'Feche o mês para criar uma prova de integridade das batidas.'}
                </span>
              </div>
              <span className="tiny subtle">
                {mirror.punches.length} batidas · {formatMinutes(mirror.month.totals.balanceMinutes)} de saldo
              </span>
            </div>
            {seal && verified === false && (
              <p className="small" style={{ marginTop: 10 }}>
                O hash das batidas não confere com o selo. Verifique a auditoria e os ajustes feitos após o
                fechamento.
              </p>
            )}
          </Card>
          <MirrorTable data={mirror} />
        </>
      )}

      <p className="tiny subtle" style={{ marginTop: 16 }}>
        Integridade sem servidor próprio é limitada: o selo detecta alterações posteriores, mas não impede que
        um administrador recalcule a cadeia. Veja DECISOES.md.
      </p>
    </>
  );
}
