import { useMemo, useState } from 'react';
import { Download, Fingerprint, ShieldCheck, Trash2 } from 'lucide-react';
import { PageTitle } from '../../components/HrLayout';
import {
  Avatar,
  Badge,
  Button,
  Card,
  InfoNote,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAdapter } from '../../auth/AuthProvider';
import { useEmployees, useRequests, useSettings } from '../../hooks/useData';
import { downloadBlob } from '../../lib/export';

export function LgpdPage() {
  const { data: employees = [], isLoading } = useEmployees();
  const { data: requests = [] } = useRequests();
  const { data: settings } = useSettings();
  const adapter = useAdapter();
  const { push } = useToast();
  const [busyId, setBusyId] = useState('');

  const retentionMonths = settings?.lgpdRetentionMonths ?? 24;
  const cutoff = useMemo(() => {
    const date = new Date();
    date.setMonth(date.getMonth() - retentionMonths);
    return date.getTime();
  }, [retentionMonths]);

  const exportSubject = async (employeeId: string) => {
    setBusyId(employeeId);
    try {
      const employee = employees.find((item) => item.id === employeeId);
      const from = new Date();
      from.setMonth(from.getMonth() - retentionMonths);
      const punches = await adapter.punches.listByEmployee(employeeId, from.getTime(), Date.now());
      const subjectRequests = requests.filter((request) => request.employeeId === employeeId);
      const payload = {
        format: 'pontolivre-titular',
        generatedAt: new Date().toISOString(),
        retentionMonths,
        employee,
        punches,
        requests: subjectRequests,
      };
      downloadBlob(
        `dados-titular-${employee?.registration ?? employeeId}.json`,
        JSON.stringify(payload, null, 2),
        'application/json',
      );
      push({ title: 'Dados exportados', description: 'Arquivo entregue no formato de portabilidade.' });
    } finally {
      setBusyId('');
    }
  };

  const removeBiometrics = async (employeeId: string, name: string) => {
    if (!window.confirm(`Excluir a biometria de ${name}? O consentimento será revogado.`)) return;
    setBusyId(employeeId);
    try {
      await adapter.faces.remove(employeeId);
      push({ title: 'Biometria excluída', description: 'O vetor foi apagado e a revogação registrada.' });
    } finally {
      setBusyId('');
    }
  };

  const oldPunches = 0; // cálculo ilustrativo; a purga exige revisão manual

  return (
    <>
      <PageTitle
        title="Central LGPD"
        description="Consentimento, portabilidade, exclusão de biometria e retenção."
      />

      <div className="grid-3" style={{ marginBottom: 16 }}>
        <div className="stat">
          <span className="stat-label">Base legal</span>
          <span className="stat-value" style={{ fontSize: 'var(--text-xl)' }}>Consentimento</span>
          <span className="stat-delta">biometria opcional</span>
        </div>
        <div className="stat">
          <span className="stat-label">Retenção configurada</span>
          <span className="stat-value">{retentionMonths}</span>
          <span className="stat-delta">meses</span>
        </div>
        <div className="stat">
          <span className="stat-label">Consentimentos ativos</span>
          <span className="stat-value">
            {employees.filter((employee) => employee.consent?.grantedAt && !employee.consent.revokedAt).length}
          </span>
          <span className="stat-delta">de {employees.length} pessoas</span>
        </div>
      </div>

      <InfoNote>
        O PontoLivre registra o consentimento no cadastro biométrico e mantém trilha de auditoria para
        cadastro, uso e exclusão. A imagem da câmera não é armazenada. Para dados antigos ({oldPunches}{' '}
        registros antes de {new Date(cutoff).toLocaleDateString('pt-BR')}), faça a revisão de retenção com o
        jurídico antes de excluir.
      </InfoNote>

      <div style={{ height: 16 }} />

      {isLoading ? (
        <Skeleton height={300} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Titular</th>
                <th>Consentimento</th>
                <th>Desde</th>
                <th style={{ textAlign: 'right' }}>Direitos</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => {
                const active = Boolean(employee.consent?.grantedAt && !employee.consent.revokedAt);
                return (
                  <tr key={employee.id}>
                    <td>
                      <div className="row" style={{ gap: 9 }}>
                        <Avatar name={employee.name} size="sm" />
                        <div>
                          <div className="cell-main">{employee.name}</div>
                          <div className="cell-sub">{employee.registration}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge variant={active ? 'solid' : 'muted'}>
                        <Fingerprint size={12} /> {active ? 'Biometria autorizada' : 'Sem biometria'}
                      </Badge>
                    </td>
                    <td className="small">
                      {employee.consent?.grantedAt
                        ? new Date(employee.consent.grantedAt).toLocaleDateString('pt-BR')
                        : '—'}
                      {employee.consent?.revokedAt && (
                        <div className="tiny subtle">
                          revogado em {new Date(employee.consent.revokedAt).toLocaleDateString('pt-BR')}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyId === employee.id}
                          onClick={() => void exportSubject(employee.id)}
                        >
                          <Download size={14} /> Exportar dados
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!active || busyId === employee.id}
                          onClick={() => void removeBiometrics(employee.id, employee.name)}
                        >
                          <Trash2 size={14} /> Excluir biometria
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Card style={{ marginTop: 16 }}>
        <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
          <ShieldCheck size={18} aria-hidden="true" />
          <div className="small muted">
            <strong style={{ color: 'var(--text)' }}>Encarregado de dados (DPO)</strong>
            <p style={{ marginTop: 4 }}>
              Defina no contrato interno o canal do encarregado. Solicitações de titulares podem ser atendidas
              por esta central; registre cada atendimento na auditoria. O sistema não substitui a avaliação
              jurídica da empresa.
            </p>
          </div>
        </div>
      </Card>
    </>
  );
}
