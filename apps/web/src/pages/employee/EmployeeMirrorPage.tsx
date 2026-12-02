import { useMemo, useState } from 'react';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, ClipboardList, Printer, ShieldCheck } from 'lucide-react';
import { monthKey } from '@pontolivre/shared';
import { EmployeeLayout } from '../../components/AppShell';
import { Avatar, Badge, Button, Skeleton } from '../../components/ui';
import { MirrorTable, MonthNav, SummaryStats, useMirror } from '../../components/mirror';
import { usePublicEmployees } from '../../hooks/useData';
import { useI18n } from '../../lib/i18n';

export function EmployeeMirrorPage() {
  const { employeeId } = useParams({ from: '/espelho/$employeeId' });
  const { data: employees = [], isLoading } = usePublicEmployees();
  const employee = employees.find((item) => item.id === employeeId);
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const data = useMirror(employeeId, employee?.scheduleId, month);
  const { t } = useI18n();

  const totals = useMemo(() => data.month.totals, [data.month.totals]);

  if (isLoading) {
    return (
      <EmployeeLayout>
        <Skeleton height={80} />
        <div style={{ height: 16 }} />
        <Skeleton height={320} />
      </EmployeeLayout>
    );
  }

  if (!employee) {
    return (
      <EmployeeLayout>
        <div className="card">
          <h1>Funcionário não encontrado</h1>
          <p className="muted" style={{ marginTop: 8 }}>
            Volte à tela inicial e escolha seu nome novamente.
          </p>
          <Link to="/" className="btn btn-secondary" style={{ marginTop: 16 }}>
            <ArrowLeft size={16} /> Voltar ao ponto
          </Link>
        </div>
      </EmployeeLayout>
    );
  }

  return (
    <EmployeeLayout>
      <div className="row-between wrap" style={{ marginBottom: 'var(--space-5)', alignItems: 'flex-start' }}>
        <div className="row" style={{ gap: 14 }}>
          <Link to="/" aria-label="Voltar" className="icon-btn">
            <ArrowLeft size={17} />
          </Link>
          <Avatar name={employee.name} src={employee.photo} size="lg" />
          <div>
            <h1 style={{ fontSize: 'var(--text-2xl)' }}>{employee.name}</h1>
            <p className="small muted">
              Matrícula {employee.registration} · {t('mirror.subtitle')}
            </p>
          </div>
        </div>
        <div className="hr-actions">
          <Link to="/solicitacoes/$employeeId" params={{ employeeId }}>
            <Button variant="secondary">
              <ClipboardList size={16} aria-hidden="true" /> {t('requests.title')}
            </Button>
          </Link>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Imprimir
          </Button>
        </div>
      </div>

      <div className="row-between wrap" style={{ marginBottom: 'var(--space-4)' }}>
        <MonthNav month={month} onChange={setMonth} label={t('mirror.month')} />
        <Badge variant="muted">
          <ShieldCheck size={12} aria-hidden="true" /> somente leitura
        </Badge>
      </div>

      <SummaryStats totals={totals} />

      <div style={{ height: 'var(--space-5)' }} />

      <MirrorTable data={data} />

      <div className="row small subtle" style={{ marginTop: 'var(--space-4)', gap: 8 }}>
        <ShieldCheck size={14} aria-hidden="true" />
        Este espelho é somente leitura. Correzioni são solicitadas ao RH e ficam registradas em auditoria.
      </div>
    </EmployeeLayout>
  );
}
