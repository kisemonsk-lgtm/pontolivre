import { useMemo, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import type { AuditEntry } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import {
  Badge,
  Button,
  EmptyState,
  Modal,
  SearchInput,
  Skeleton,
} from '../../components/ui';
import { useAudit } from '../../hooks/useData';
import { exportCsv } from '../../lib/export';

export function AuditPage() {
  const { data: audit = [], isLoading } = useAudit();
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [open, setOpen] = useState<AuditEntry | null>(null);

  const actions = useMemo(
    () => [...new Set(audit.map((entry) => entry.action))].sort(),
    [audit],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return audit.filter((entry) => {
      if (action && entry.action !== action) return false;
      if (!term) return true;
      return (
        entry.actorEmail.toLowerCase().includes(term) ||
        entry.action.toLowerCase().includes(term) ||
        entry.justification.toLowerCase().includes(term) ||
        entry.entityId.toLowerCase().includes(term)
      );
    });
  }, [audit, search, action]);

  return (
    <>
      <PageTitle
        title="Trilha de auditoria"
        description="Registro imutável de toda alteração feita pelo RH, com autor e justificativa."
        actions={
          <Button
            variant="secondary"
            onClick={() =>
              exportCsv(
                'auditoria.csv',
                ['data', 'autor', 'acao', 'entidade', 'id', 'justificativa'],
                filtered.map((entry) => [
                  new Date(entry.at).toISOString(),
                  entry.actorEmail,
                  entry.action,
                  entry.entity,
                  entry.entityId,
                  entry.justification,
                ]),
              )
            }
            disabled={filtered.length === 0}
          >
            Exportar CSV
          </Button>
        }
      />

      <div className="row wrap" style={{ gap: 12, marginBottom: 16 }}>
        <SearchInput
          label="Buscar na auditoria"
          placeholder="Buscar por autor, ação, justificativa ou ID"
          value={search}
          onChange={setSearch}
          className="grow"
        />
        <select
          className="select"
          style={{ width: 240 }}
          aria-label="Filtrar por ação"
          value={action}
          onChange={(event) => setAction(event.target.value)}
        >
          <option value="">Todas as ações</option>
          {actions.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <Skeleton height={320} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ScrollText size={24} />}
          title="Nenhum registro"
          description="Alterações de cadastro, jornada e ponto aparecem aqui."
        />
      ) : (
        <div className="table-wrap">
          <table className="table table-compact">
            <thead>
              <tr>
                <th>Quando</th>
                <th>Autor</th>
                <th>Ação</th>
                <th>Entidade</th>
                <th>Justificativa</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => (
                <tr key={entry.id}>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>
                    {new Date(entry.at).toLocaleString('pt-BR')}
                  </td>
                  <td className="small">{entry.actorEmail}</td>
                  <td><Badge variant="muted">{entry.action}</Badge></td>
                  <td className="small mono">{entry.entity}/{entry.entityId.slice(0, 8)}</td>
                  <td className="small" style={{ maxWidth: 340 }}>
                    <span className="clamp-2">{entry.justification || '—'}</span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <Button variant="ghost" size="sm" onClick={() => setOpen(entry)}>
                      Detalhes
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="tiny subtle row" style={{ marginTop: 12, gap: 6 }}>
        <Search size={12} /> {filtered.length} de {audit.length} registros · retenção conforme política de LGPD.
      </p>

      <Modal
        open={Boolean(open)}
        onOpenChange={(value) => !value && setOpen(null)}
        title="Detalhes da auditoria"
        description={open ? `${open.action} · ${new Date(open.at).toLocaleString('pt-BR')}` : undefined}
        wide
      >
        {open && (
          <div className="stack">
            <dl className="detail-list">
              <div><dt>Autor</dt><dd>{open.actorEmail} ({open.actorUid})</dd></div>
              <div><dt>Entidade</dt><dd>{open.entity} / {open.entityId}</dd></div>
              <div><dt>Justificativa</dt><dd>{open.justification || '—'}</dd></div>
            </dl>
            <div className="grid-2">
              <div>
                <span className="label">Antes</span>
                <pre className="json-block">{JSON.stringify(open.before ?? null, null, 2)}</pre>
              </div>
              <div>
                <span className="label">Depois</span>
                <pre className="json-block">{JSON.stringify(open.after ?? null, null, 2)}</pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
