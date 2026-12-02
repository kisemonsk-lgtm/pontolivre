import { useMemo, useState } from 'react';
import { Link, useParams } from '@tanstack/react-router';
import {
  ArrowLeft,
  CalendarDays,
  Fingerprint,
  History,
  Pencil,
  ScanFace,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { Punch, TimeRequest } from '@pontolivre/shared';
import { formatMinutes, humanDate, monthKey, toDateKey } from '@pontolivre/shared';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Skeleton,
  StatusBadge,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  useToast,
} from '../../components/ui';
import { MirrorTable, MonthNav, SummaryStats, monthLabel, useMirror } from '../../components/mirror';
import { FaceEnrollDialog } from '../../face/FaceEnrollDialog';
import { useAdapter } from '../../auth/AuthProvider';
import {
  useAdjustPunch,
  useAudit,
  useCancelPunch,
  useEmployee,
  useRequests,
  useSchedules,
  useUpdateEmployee,
} from '../../hooks/useData';
import { EmployeeFormModal } from './EmployeeForm';

const statusLabels: Record<string, string> = {
  active: 'Ativo',
  vacation: 'Férias',
  inactive: 'Desligado',
  valid: 'Válida',
  pending_review: 'Pendente',
  cancelled: 'Cancelada',
};

const requestStatus: Record<string, string> = {
  pending: 'Pendente',
  approved: 'Aprovada',
  rejected: 'Recusada',
  cancelled: 'Cancelada',
};

const requestKind: Record<string, string> = {
  justification: 'Justificativa',
  certificate: 'Atestado',
  forgot: 'Esquecimento',
  adjustment: 'Ajuste',
  vacation: 'Férias',
};

export function EmployeeDetailPage() {
  const { employeeId } = useParams({ from: '/rh/funcionarios/$employeeId' });
  const { data: employee, isLoading } = useEmployee(employeeId);
  const { data: schedules = [] } = useSchedules();
  const { data: requests = [] } = useRequests();
  const { data: audit = [] } = useAudit();
  const adapter = useAdapter();
  const adjustPunch = useAdjustPunch();
  const cancelPunch = useCancelPunch();
  const updateEmployee = useUpdateEmployee();
  const { push } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [faceOpen, setFaceOpen] = useState(false);
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [adjusting, setAdjusting] = useState<Punch | null>(null);
  const [cancelling, setCancelling] = useState<Punch | null>(null);
  const [newTime, setNewTime] = useState('08:00');
  const [justification, setJustification] = useState('');
  const [error, setError] = useState('');

  const mirror = useMirror(employeeId, employee?.scheduleId, month);
  const schedule = schedules.find((item) => item.id === employee?.scheduleId);
  const ownRequests = requests.filter((request) => request.employeeId === employeeId);
  const ownAudit = audit.filter(
    (entry) =>
      entry.entityId === employeeId ||
      ((entry.before as { employeeId?: string } | null)?.employeeId === employeeId) ||
      ((entry.after as { employeeId?: string } | null)?.employeeId === employeeId),
  );

  const punchSuggestions = useMemo(() => {
    const byDay = new Map<string, Punch[]>();
    for (const punch of mirror.punchesByDay) {
      byDay.set(punch[0], punch[1]);
    }
    return byDay;
  }, [mirror.punchesByDay]);

  if (isLoading) {
    return <Skeleton height={420} />;
  }

  if (!employee) {
    return (
      <EmptyState
        icon={<UserRound size={24} />}
        title="Funcionário não encontrado"
        action={
          <Link to="/rh/funcionarios" className="btn btn-secondary">
            Voltar para a lista
          </Link>
        }
      />
    );
  }

  const openAdjust = (punch: Punch) => {
    setAdjusting(punch);
    setNewTime(new Date(punch.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    setJustification('');
    setError('');
  };

  const openCancel = (punch: Punch) => {
    setCancelling(punch);
    setJustification('');
    setError('');
  };

  const submitAdjust = async () => {
    if (!adjusting) return;
    setError('');
    try {
      await adjustPunch.mutateAsync({ id: adjusting.id, update: { at: adjusting.at, newTime, justification } });
      push({ title: 'Batida ajustada', description: 'A alteração foi registrada em auditoria.' });
      setAdjusting(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível ajustar.');
    }
  };

  const submitCancel = async () => {
    if (!cancelling) return;
    setError('');
    try {
      await cancelPunch.mutateAsync({ id: cancelling.id, justification });
      push({ title: 'Batida cancelada', description: 'O registro foi preservado e marcado como cancelado.' });
      setCancelling(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível cancelar.');
    }
  };

  const removeFace = async () => {
    if (!window.confirm('Excluir a biometria deste funcionário? A ação é irreversível e registrada em auditoria.')) {
      return;
    }
    await adapter.faces.remove(employee.id);
    push({ title: 'Biometria excluída', description: 'O consentimento foi revogado e o vetor apagado.' });
  };

  const terminate = async () => {
    if (!window.confirm('Marcar este funcionário como desligado? Ele deixa de aparecer na tela de ponto.')) return;
    await updateEmployee.mutateAsync({ id: employee.id, input: { status: 'inactive' } });
    push({ title: 'Funcionário desligado', description: 'O histórico e as batidas foram preservados.' });
  };

  return (
    <>
      <Link to="/rh/funcionarios" className="row small subtle" style={{ gap: 6, marginBottom: 16, textDecoration: 'none' }}>
        <ArrowLeft size={15} /> Funcionários
      </Link>

      <div className="employee-profile">
        <Avatar name={employee.name} src={employee.photo} size="xl" />
        <div className="grow">
          <div className="row wrap" style={{ gap: 10 }}>
            <h1 style={{ fontSize: 'var(--text-2xl)' }}>{employee.name}</h1>
            <StatusBadge status={employee.status} labels={statusLabels} />
          </div>
          <p className="muted small" style={{ marginTop: 4 }}>
            {employee.position} · {employee.department} · matrícula {employee.registration}
          </p>
          <div className="row wrap tiny subtle" style={{ gap: 14, marginTop: 8 }}>
            <span className="row" style={{ gap: 5 }}>
              <CalendarDays size={13} /> admissão {employee.admissionDate.split('-').reverse().join('/')}
            </span>
            <span className="row" style={{ gap: 5 }}>
              <ShieldCheck size={13} /> {schedule?.name ?? 'sem jornada'}
            </span>
            <span className="row" style={{ gap: 5 }}>
              <Fingerprint size={13} /> biometria {employee.consent?.grantedAt && !employee.consent.revokedAt ? 'ativa' : 'não autorizada'}
            </span>
          </div>
        </div>
        <div className="hr-actions">
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil size={15} /> Editar
          </Button>
          <Button variant="ghost" onClick={() => void terminate()} disabled={employee.status === 'inactive'}>
            Desligar
          </Button>
        </div>
      </div>

      <Tabs defaultValue="perfil" style={{ marginTop: 'var(--space-5)' }}>
        <TabsList label="Seções do funcionário">
          <TabsTrigger value="perfil">Perfil</TabsTrigger>
          <TabsTrigger value="ponto">Ponto</TabsTrigger>
          <TabsTrigger value="solicitacoes">Solicitações</TabsTrigger>
          <TabsTrigger value="biometria">Biometria e LGPD</TabsTrigger>
          <TabsTrigger value="auditoria">Auditoria</TabsTrigger>
        </TabsList>

        <TabsContent value="perfil">
          <div className="grid-2">
            <Card>
              <h2 className="card-title" style={{ marginBottom: 16 }}>Dados pessoais</h2>
              <dl className="detail-list">
                <div><dt>E-mail</dt><dd>{employee.email || '—'}</dd></div>
                <div><dt>Telefone</dt><dd>{employee.phone || '—'}</dd></div>
                <div><dt>CPF</dt><dd>{employee.cpf || '—'}</dd></div>
                <div><dt>Admissão</dt><dd>{humanDate(employee.admissionDate)}</dd></div>
                <div><dt>Situação</dt><dd>{statusLabels[employee.status]}</dd></div>
              </dl>
            </Card>
            <Card>
              <h2 className="card-title" style={{ marginBottom: 16 }}>Jornada e observações</h2>
              <dl className="detail-list">
                <div><dt>Jornada</dt><dd>{schedule?.name ?? '—'}</dd></div>
                <div><dt>Tolerância</dt><dd>{schedule ? `${schedule.toleranceMinutes} min` : '—'}</dd></div>
                <div><dt>Intervalo mínimo</dt><dd>{schedule ? `${schedule.minIntervalSeconds}s` : '—'}</dd></div>
                <div><dt>Observações</dt><dd>{employee.notes || '—'}</dd></div>
              </dl>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ponto">
          <div className="row-between wrap" style={{ marginBottom: 16 }}>
            <MonthNav month={month} onChange={setMonth} label={monthLabel(month)} />
            <Badge variant="muted">ajustes com justificativa</Badge>
          </div>
          <SummaryStats totals={mirror.month.totals} />
          <div style={{ height: 16 }} />
          <MirrorTable data={mirror} />

          <Card style={{ marginTop: 16 }}>
            <h2 className="card-title" style={{ marginBottom: 12 }}>Ajustes do mês</h2>
            {punchSuggestions.size === 0 ? (
              <p className="small muted">Nenhuma batida para ajustar.</p>
            ) : (
              <div className="stack-sm">
                {[...punchSuggestions.entries()]
                  .filter(([date]) => date.startsWith(month))
                  .sort((a, b) => b[0].localeCompare(a[0]))
                  .slice(0, 10)
                  .map(([date, punches]) => (
                    <div key={date} className="punch-adjust-row">
                      <span className="small" style={{ minWidth: 90 }}>{date.split('-').reverse().join('/')}</span>
                      <div className="punch-chips grow">
                        {punches.map((punch) => (
                          <span key={punch.id} className="punch-chip" data-pending={punch.status !== 'valid'}>
                            {new Date(punch.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            {punch.status !== 'cancelled' && (
                              <span className="punch-actions">
                                <button type="button" onClick={() => openAdjust(punch)} aria-label="Ajustar batida">
                                  <Pencil size={11} />
                                </button>
                                <button type="button" onClick={() => openCancel(punch)} aria-label="Cancelar batida">
                                  <Trash2 size={11} />
                                </button>
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => openAdjust(punches[0]!)}>
                        Ajustar
                      </Button>
                    </div>
                  ))}
              </div>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="solicitacoes">
          {ownRequests.length === 0 ? (
            <EmptyState title="Sem solicitações" description="Nada enviado por este funcionário até agora." />
          ) : (
            <div className="stack">
              {ownRequests.map((request: TimeRequest) => (
                <Card key={request.id}>
                  <div className="row-between wrap">
                    <div>
                      <div className="row" style={{ gap: 8 }}>
                        <strong>{requestKind[request.kind] ?? request.kind}</strong>
                        <StatusBadge status={request.status} labels={requestStatus} />
                      </div>
                      <p className="tiny subtle" style={{ marginTop: 4 }}>
                        Referência {request.date.split('-').reverse().join('/')} · criada em{' '}
                        {new Date(request.createdAt).toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                  <p className="small" style={{ marginTop: 10 }}>{request.reason}</p>
                  {request.decisionNote && <p className="tiny subtle" style={{ marginTop: 8 }}>Retorno: {request.decisionNote}</p>}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="biometria">
          <div className="grid-2">
            <Card>
              <h2 className="card-title" style={{ marginBottom: 12 }}>Reconhecimento facial</h2>
              <p className="small muted">
                {employee.consent?.grantedAt && !employee.consent.revokedAt
                  ? `Consentimento registrado em ${new Date(employee.consent.grantedAt).toLocaleString('pt-BR')} (versão ${employee.consent.version}).`
                  : 'Nenhum consentimento ativo. O funcionário pode bater ponto pelo nome.'}
              </p>
              <div className="row wrap" style={{ marginTop: 16 }}>
                <Button onClick={() => setFaceOpen(true)}>
                  <ScanFace size={16} /> {employee.consent?.grantedAt ? 'Refazer biometria' : 'Cadastrar biometria'}
                </Button>
                <Button variant="ghost" onClick={() => void removeFace()}>
                  <Trash2 size={16} /> Excluir biometria
                </Button>
              </div>
            </Card>
            <Card>
              <h2 className="card-title" style={{ marginBottom: 12 }}>Como protegemos</h2>
              <ul className="stack-sm small" style={{ paddingLeft: 18, margin: 0, color: 'var(--text-muted)' }}>
                <li>Vetores criptografados com AES-GCM; imagens não são armazenadas.</li>
                <li>Somente quiosques autorizados pelo RH carregam os vetores.</li>
                <li>Consentimento, cadastro e exclusão ficam na trilha de auditoria.</li>
                <li>Revogação disponível a qualquer momento, sem burocracia.</li>
              </ul>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="auditoria">
          {ownAudit.length === 0 ? (
            <EmptyState icon={<History size={24} />} title="Sem registros" description="Alterações deste funcionário aparecerão aqui." />
          ) : (
            <div className="table-wrap">
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th>Quando</th>
                    <th>Quem</th>
                    <th>Ação</th>
                    <th>Justificativa</th>
                  </tr>
                </thead>
                <tbody>
                  {ownAudit.map((entry) => (
                    <tr key={entry.id}>
                      <td className="small">{new Date(entry.at).toLocaleString('pt-BR')}</td>
                      <td className="small">{entry.actorEmail}</td>
                      <td><Badge variant="muted">{entry.action}</Badge></td>
                      <td className="small">{entry.justification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <EmployeeFormModal open={editOpen} onOpenChange={setEditOpen} employee={employee} />
      <FaceEnrollDialog open={faceOpen} onOpenChange={setFaceOpen} employee={employee} />

      <Modal
        open={Boolean(adjusting)}
        onOpenChange={(value) => !value && setAdjusting(null)}
        title="Ajustar batida"
        description="O horário original é preservado no registro de auditoria."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjusting(null)}>Cancelar</Button>
            <Button onClick={() => void submitAdjust()} disabled={adjustPunch.isPending}>
              {adjustPunch.isPending ? 'Salvando…' : 'Salvar ajuste'}
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Novo horário" htmlFor="adjust-time">
            <Input id="adjust-time" type="time" value={newTime} onChange={(event) => setNewTime(event.target.value)} />
          </Field>
          <Field label="Justificativa (obrigatória)" htmlFor="adjust-reason">
            <Textarea
              id="adjust-reason"
              value={justification}
              onChange={(event) => setJustification(event.target.value)}
              placeholder="Ex.: funcionário esqueceu de bater a saída; confirmado com o supervisor."
            />
          </Field>
          {error && <p className="small" role="alert">{error}</p>}
        </div>
      </Modal>

      <Modal
        open={Boolean(cancelling)}
        onOpenChange={(value) => !value && setCancelling(null)}
        title="Cancelar batida"
        description="A batida não é apagada: ela fica marcada como cancelada com a justificativa."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelling(null)}>Voltar</Button>
            <Button onClick={() => void submitCancel()} disabled={cancelPunch.isPending}>
              {cancelPunch.isPending ? 'Cancelando…' : 'Confirmar cancelamento'}
            </Button>
          </>
        }
      >
        <div className="stack">
          <p className="small muted">
            {cancelling
              ? new Date(cancelling.at).toLocaleString('pt-BR')
              : ''}
          </p>
          <Field label="Justificativa (obrigatória)" htmlFor="cancel-reason">
            <Textarea
              id="cancel-reason"
              value={justification}
              onChange={(event) => setJustification(event.target.value)}
              placeholder="Explique por que esta batida deve ser desconsiderada."
            />
          </Field>
          {error && <p className="small" role="alert">{error}</p>}
        </div>
      </Modal>

      <p className="tiny subtle" style={{ marginTop: 16 }}>
        {punchSuggestions.size > 0 ? `${punchSuggestions.size} dias com batidas em ${monthLabel(month)}.` : ''} Última atualização:{' '}
        {employee.updatedAt ? new Date(employee.updatedAt).toLocaleString('pt-BR') : '—'}
      </p>
    </>
  );
}
