import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, FileText, Paperclip, Plus, ShieldCheck } from 'lucide-react';
import type { RequestKind, TimeRequest } from '@pontolivre/shared';
import { requestSchema } from '@pontolivre/shared';
import { EmployeeLayout } from '../../components/AppShell';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  NativeSelect,
  Skeleton,
  StatusBadge,
  Textarea,
  Input,
  useToast,
} from '../../components/ui';
import { useAdapter } from '../../auth/AuthProvider';
import { usePublicEmployees } from '../../hooks/useData';
import { useI18n } from '../../lib/i18n';

const KINDS: RequestKind[] = ['justification', 'certificate', 'forgot', 'adjustment', 'vacation'];

function storageKey(employeeId: string): string {
  return `pontolivre:requests:${employeeId}`;
}

function readIds(employeeId: string): string[] {
  try {
    const raw = localStorage.getItem(storageKey(employeeId));
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeIds(employeeId: string, ids: string[]): void {
  try {
    localStorage.setItem(storageKey(employeeId), JSON.stringify(ids));
  } catch {
    /* armazenamento indisponível */
  }
}

const statusLabels: Record<string, string> = {
  pending: 'Pendente',
  approved: 'Aprovada',
  rejected: 'Recusada',
  cancelled: 'Cancelada',
};

export function EmployeeRequestsPage() {
  const { employeeId } = useParams({ from: '/solicitacoes/$employeeId' });
  const { t } = useI18n();
  const adapter = useAdapter();
  const { data: employees = [] } = usePublicEmployees();
  const employee = employees.find((item) => item.id === employeeId);
  const queryClient = useQueryClient();
  const { push } = useToast();

  const [ids, setIds] = useState<string[]>(() => readIds(employeeId));
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<RequestKind>('justification');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; data: string } | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setIds(readIds(employeeId));
  }, [employeeId]);

  const query = useQuery({
    queryKey: ['my-requests', employeeId, ids.join(',')],
    queryFn: async () => {
      const requests = await Promise.all(ids.map((id) => adapter.requests.get(id)));
      return requests.filter((request): request is TimeRequest => Boolean(request));
    },
    enabled: ids.length > 0,
  });

  const list = useMemo(
    () => (query.data ?? []).slice().sort((a, b) => b.createdAt - a.createdAt),
    [query.data],
  );

  const onFile = async (file: File | undefined) => {
    if (!file) {
      setAttachment(null);
      return;
    }
    if (file.size > 700_000) {
      setError('Anexo muito grande. Use um arquivo de até 700 KB.');
      return;
    }
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    setAttachment({ name: file.name, data });
    setError('');
  };

  const submit = async () => {
    setError('');
    const parsed = requestSchema.safeParse({
      employeeId,
      kind,
      date,
      reason,
      attachmentName: attachment?.name,
      attachmentData: attachment?.data,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira os campos.');
      return;
    }
    setSaving(true);
    try {
      const request = await adapter.requests.create({
        employeeId,
        kind,
        date,
        reason,
        attachmentName: attachment?.name,
        attachmentData: attachment?.data,
      });
      const next = [request.id, ...ids];
      setIds(next);
      writeIds(employeeId, next);
      await queryClient.invalidateQueries({ queryKey: ['my-requests'] });
      push({ title: t('requests.sent'), description: t('requests.sentBody') });
      setOpen(false);
      setReason('');
      setAttachment(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível enviar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <EmployeeLayout>
      <div
        className="row-between wrap"
        style={{ marginBottom: 'var(--space-5)', alignItems: 'flex-start' }}
      >
        <div className="row" style={{ gap: 14 }}>
          <Link to="/" aria-label="Voltar" className="icon-btn">
            <ArrowLeft size={17} />
          </Link>
          {employee && <Avatar name={employee.name} size="lg" />}
          <div>
            <h1 style={{ fontSize: 'var(--text-2xl)' }}>{t('requests.title')}</h1>
            <p className="small muted">
              {employee ? `${employee.name} · matrícula ${employee.registration}` : 'Solicitações'}
            </p>
          </div>
        </div>
        <div className="hr-actions">
          <Link to="/espelho/$employeeId" params={{ employeeId }}>
            <Button variant="secondary">
              {t('mirror.title')} <ArrowRight size={16} />
            </Button>
          </Link>
          <Button onClick={() => setOpen(true)}>
            <Plus size={16} aria-hidden="true" /> {t('requests.new')}
          </Button>
        </div>
      </div>

      {query.isLoading ? (
        <div className="stack">
          <Skeleton height={92} />
          <Skeleton height={92} />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<FileText size={22} />}
          title={t('requests.empty')}
          description="Justificativas, atestados e ajustes ficam pendentes até a aprovação do RH."
          action={
            <Button onClick={() => setOpen(true)}>
              <Plus size={16} /> {t('requests.new')}
            </Button>
          }
        />
      ) : (
        <div className="stack">
          {list.map((request) => (
            <article key={request.id} className="request-card">
              <div className="row-between wrap" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="row" style={{ gap: 8 }}>
                    <strong>{t(`requests.kind.${request.kind}`)}</strong>
                    <StatusBadge status={request.status} labels={statusLabels} />
                  </div>
                  <p className="small muted" style={{ marginTop: 4 }}>
                    Referência {formatDate(request.date)} · enviada em{' '}
                    {formatDateTime(request.createdAt)}
                  </p>
                </div>
                {request.attachmentName && (
                  <Badge variant="muted">
                    <Paperclip size={12} aria-hidden="true" /> {request.attachmentName}
                  </Badge>
                )}
              </div>
              <p className="small" style={{ marginTop: 10 }}>
                {request.reason}
              </p>
              {request.decisionNote && (
                <p
                  className="tiny subtle"
                  style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}
                >
                  Retorno do RH: {request.decisionNote}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      <div className="row small subtle" style={{ marginTop: 'var(--space-5)', gap: 8 }}>
        <ShieldCheck size={14} aria-hidden="true" />O histórico fica neste navegador. Em outro
        aparelho, o RH pode consultar a solicitação pelo seu nome.
      </div>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t('requests.new')}
        description="Sua solicitação ficará pendente até a análise do RH."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void submit()} disabled={saving}>
              {saving ? 'Enviando…' : t('requests.send')}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="grid-2">
            <Field label={t('requests.kind')} htmlFor="request-kind">
              <NativeSelect
                id="request-kind"
                value={kind}
                onChange={(event) => setKind(event.target.value as RequestKind)}
              >
                {KINDS.map((item) => (
                  <option key={item} value={item}>
                    {t(`requests.kind.${item}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={t('requests.date')} htmlFor="request-date">
              <Input
                id="request-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>
          </div>
          <Field label={t('requests.reason')} htmlFor="request-reason" error={error}>
            <Textarea
              id="request-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Descreva o que aconteceu com o máximo de detalhes."
              aria-invalid={Boolean(error)}
            />
          </Field>
          <Field
            label={t('requests.attachment')}
            htmlFor="request-file"
            hint="PDF ou imagem, até 700 KB."
          >
            <input
              id="request-file"
              className="input"
              type="file"
              accept="image/*,application/pdf"
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </Field>
          {attachment && (
            <Badge variant="muted">
              <Paperclip size={12} /> {attachment.name}
            </Badge>
          )}
        </div>
      </Modal>
    </EmployeeLayout>
  );
}

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR');
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
