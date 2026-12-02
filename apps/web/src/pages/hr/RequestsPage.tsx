import { useMemo, useState } from 'react';
import { Check, ClipboardList, Download, X } from 'lucide-react';
import type { TimeRequest } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  SearchInput,
  Skeleton,
  StatusBadge,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  useToast,
} from '../../components/ui';
import { useDecideRequest, useEmployees, useRequests } from '../../hooks/useData';

const statusLabels: Record<string, string> = {
  pending: 'Pendente',
  approved: 'Aprovada',
  rejected: 'Recusada',
  cancelled: 'Cancelada',
};

const kindLabels: Record<string, string> = {
  justification: 'Justificativa',
  certificate: 'Atestado',
  forgot: 'Esquecimento',
  adjustment: 'Ajuste',
  vacation: 'Férias',
};

export function HrRequestsPage() {
  const { data: requests = [], isLoading } = useRequests();
  const { data: employees = [] } = useEmployees();
  const decide = useDecideRequest();
  const { push } = useToast();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [decision, setDecision] = useState<{ request: TimeRequest; status: 'approved' | 'rejected' } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

  const employeeById = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);

  const filter = (status?: string) => {
    const term = search.trim().toLowerCase();
    return requests.filter((request) => {
      if (status && request.status !== status) return false;
      if (!term) return true;
      const employee = employeeById.get(request.employeeId);
      return (
        (employee?.name.toLowerCase().includes(term) ?? false) ||
        request.reason.toLowerCase().includes(term)
      );
    });
  };

  const pending = filter('pending');
  const selectedPending = pending.filter((request) => selected.includes(request.id));

  const submitDecision = async () => {
    if (!decision) return;
    setError('');
    try {
      await decide.mutateAsync({
        id: decision.request.id,
        decision: { status: decision.status, note: note || undefined },
      });
      push({
        title: decision.status === 'approved' ? 'Solicitação aprovada' : 'Solicitação recusada',
        description: 'A decisão foi registrada em auditoria.',
      });
      setDecision(null);
      setNote('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
    }
  };

  const approveBatch = async () => {
    if (selectedPending.length === 0) return;
    setBatchBusy(true);
    try {
      for (const request of selectedPending) {
        await decide.mutateAsync({ id: request.id, decision: { status: 'approved', note: 'Aprovação em lote' } });
      }
      setSelected([]);
      push({ title: `${selectedPending.length} solicitações aprovadas` });
    } finally {
      setBatchBusy(false);
    }
  };

  const table = (list: TimeRequest[], withSelection: boolean) => {
    if (isLoading) return <Skeleton height={280} />;
    if (list.length === 0) {
      return (
        <EmptyState
          icon={<ClipboardList size={24} />}
          title="Nenhuma solicitação"
          description="Quando alguém enviar uma justificativa, ela aparece aqui."
        />
      );
    }
    return (
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {withSelection && <th style={{ width: 36 }} aria-label="Seleção" />}
              <th>Funcionário</th>
              <th>Tipo</th>
              <th>Referência</th>
              <th>Motivo</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {list.map((request) => {
              const employee = employeeById.get(request.employeeId);
              return (
                <tr key={request.id}>
                  {withSelection && (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Selecionar solicitação de ${employee?.name ?? 'funcionário'}`}
                        checked={selected.includes(request.id)}
                        onChange={(event) =>
                          setSelected((current) =>
                            event.target.checked
                              ? [...current, request.id]
                              : current.filter((id) => id !== request.id),
                          )
                        }
                      />
                    </td>
                  )}
                  <td>
                    <div className="row" style={{ gap: 9 }}>
                      <Avatar name={employee?.name ?? '?'} size="sm" />
                      <div>
                        <div className="cell-main">{employee?.name ?? 'Funcionário'}</div>
                        <div className="cell-sub">{employee?.department ?? '—'}</div>
                      </div>
                    </div>
                  </td>
                  <td><Badge variant="muted">{kindLabels[request.kind] ?? request.kind}</Badge></td>
                  <td className="small">{request.date.split('-').reverse().join('/')}</td>
                  <td className="small" style={{ maxWidth: 320 }}>
                    <span className="clamp-2">{request.reason}</span>
                    {request.attachmentName && (
                      <a
                        href={request.attachmentData ?? '#'}
                        download={request.attachmentName}
                        className="row tiny"
                        style={{ gap: 4, marginTop: 4 }}
                      >
                        <Download size={12} /> {request.attachmentName}
                      </a>
                    )}
                  </td>
                  <td><StatusBadge status={request.status} labels={statusLabels} /></td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {request.status === 'pending' ? (
                      <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
                        <Button size="sm" variant="secondary" onClick={() => { setDecision({ request, status: 'rejected' }); setNote(''); }}>
                          <X size={14} /> Recusar
                        </Button>
                        <Button size="sm" onClick={() => { setDecision({ request, status: 'approved' }); setNote(''); }}>
                          <Check size={14} /> Aprovar
                        </Button>
                      </div>
                    ) : (
                      <span className="tiny subtle">
                        {request.decidedAt ? new Date(request.decidedAt).toLocaleDateString('pt-BR') : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <>
      <PageTitle
        title="Solicitações"
        description="Justificativas, atestados, esquecimentos e ajustes enviados pelos funcionários."
        actions={
          selectedPending.length > 0 ? (
            <Button onClick={() => void approveBatch()} disabled={batchBusy}>
              <Check size={16} /> {batchBusy ? 'Aprovando…' : `Aprovar ${selectedPending.length}`}
            </Button>
          ) : undefined
        }
      />

      <div className="row" style={{ marginBottom: 16 }}>
        <SearchInput
          label="Buscar solicitações"
          placeholder="Buscar por nome ou motivo"
          value={search}
          onChange={setSearch}
          className="grow"
        />
      </div>

      <Tabs defaultValue="pendentes">
        <TabsList label="Filtro de solicitações">
          <TabsTrigger value="pendentes">Pendentes ({pending.length})</TabsTrigger>
          <TabsTrigger value="todas">Todas ({requests.length})</TabsTrigger>
          <TabsTrigger value="aprovadas">Aprovadas</TabsTrigger>
          <TabsTrigger value="recusadas">Recusadas</TabsTrigger>
        </TabsList>
        <TabsContent value="pendentes">{table(pending, true)}</TabsContent>
        <TabsContent value="todas">{table(filter(), false)}</TabsContent>
        <TabsContent value="aprovadas">{table(filter('approved'), false)}</TabsContent>
        <TabsContent value="recusadas">{table(filter('rejected'), false)}</TabsContent>
      </Tabs>

      <Modal
        open={Boolean(decision)}
        onOpenChange={(value) => !value && setDecision(null)}
        title={decision?.status === 'approved' ? 'Aprovar solicitação' : 'Recusar solicitação'}
        description={decision ? `${employeeById.get(decision.request.employeeId)?.name ?? 'Funcionário'} · ${kindLabels[decision.request.kind]}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDecision(null)}>Cancelar</Button>
            <Button onClick={() => void submitDecision()} disabled={decide.isPending}>
              {decide.isPending ? 'Salvando…' : 'Confirmar decisão'}
            </Button>
          </>
        }
      >
        <div className="stack">
          <p className="small muted">{decision?.request.reason}</p>
          <Field label="Observação para o funcionário" htmlFor="decision-note" hint="Opcional, mas recomendado.">
            <Textarea
              id="decision-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ex.: aprovado conforme atestado recebido."
            />
          </Field>
          {error && <p className="small" role="alert">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
