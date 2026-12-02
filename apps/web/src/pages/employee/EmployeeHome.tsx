import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowRight,
  Check,
  Clock3,
  Fingerprint,
  ScanFace,
  Search,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import type { PublicEmployee, Punch } from '@pontolivre/shared';
import { humanDate, humanTime } from '@pontolivre/shared';
import { EmployeeLayout } from '../../components/AppShell';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Modal,
  SearchInput,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useToast,
} from '../../components/ui';
import { useAdapter } from '../../auth/AuthProvider';
import { useCreatePunch, usePublicEmployees } from '../../hooks/useData';
import { useI18n } from '../../lib/i18n';
import { fuzzyMatch } from '../../lib/utils';
import { FacePunchTab } from '../../face/FacePunchTab';

const RECENT_KEY = 'pontolivre:lastEmployee';

interface LastReceipt {
  employeeId: string;
  employeeName: string;
  at: number;
  label: string;
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  return now;
}

function punchLabel(index: number): string {
  const labels = ['Entrada', 'Saída', 'Entrada', 'Saída', 'Entrada', 'Saída'];
  return labels[index] ?? `Registro ${index + 1}`;
}

export function EmployeeHome() {
  const { t } = useI18n();
  const now = useClock();
  const navigate = useNavigate();
  const { data: employees = [], isLoading } = usePublicEmployees();
  const createPunch = useCreatePunch();
  const adapter = useAdapter();
  const { push } = useToast();

  const [flow, setFlow] = useState<'punch' | 'mirror' | null>(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<PublicEmployee | null>(null);
  const [result, setResult] = useState<{
    employee: PublicEmployee;
    punch: Punch;
    label: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [last, setLast] = useState<LastReceipt | null>(() => {
    try {
      const raw = localStorage.getItem('pontolivre:lastReceipt');
      return raw ? (JSON.parse(raw) as LastReceipt) : null;
    } catch {
      return null;
    }
  });
  const [lastEmployeeId, setLastEmployeeId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(RECENT_KEY);
    } catch {
      return null;
    }
  });

  const recent = useMemo(
    () => employees.filter((employee) => employee.id === lastEmployeeId),
    [employees, lastEmployeeId],
  );

  const filtered = useMemo(() => {
    const list = employees.filter(
      (employee) => fuzzyMatch(employee.name, search) || fuzzyMatch(employee.registration, search),
    );
    return [...list].sort((a, b) => {
      if (a.id === lastEmployeeId) return -1;
      if (b.id === lastEmployeeId) return 1;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [employees, search, lastEmployeeId]);

  const open = (mode: 'punch' | 'mirror') => {
    setFlow(mode);
    setSelected(null);
    setError('');
    setSearch('');
  };

  const close = () => {
    setFlow(null);
    setSelected(null);
    setError('');
  };

  const pick = (employee: PublicEmployee) => {
    if (flow === 'mirror') {
      remember(employee.id);
      void navigate({ to: '/espelho/$employeeId', params: { employeeId: employee.id } });
      close();
      return;
    }
    setSelected(employee);
  };

  const confirmPunch = async () => {
    if (!selected) return;
    setError('');
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayPunches = await adapter.punches.listByEmployee(
        selected.id,
        todayStart.getTime(),
        Date.now(),
      );
      const index = todayPunches.filter((punch) => punch.status !== 'cancelled').length;
      const punch = await createPunch.mutateAsync({ employeeId: selected.id, method: 'name' });
      const label = punchLabel(index);
      setResult({ employee: selected, punch, label });
      remember(selected.id);
      const receipt: LastReceipt = {
        employeeId: selected.id,
        employeeName: selected.name,
        at: punch.at,
        label,
      };
      setLast(receipt);
      try {
        localStorage.setItem('pontolivre:lastReceipt', JSON.stringify(receipt));
      } catch {
        /* armazenamento indisponível */
      }
      push({
        title: t('clock.doneTitle'),
        description: `${selected.name} · ${humanTime(punch.at)}`,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível registrar o ponto.');
    }
  };

  const onFaceRecognized = async (employee: PublicEmployee) => {
    setSelected(employee);
    setFlow('punch');
  };

  return (
    <EmployeeLayout>
      <div className="employee-grid">
        <section className="clock-card" aria-labelledby="relogio">
          <span className="clock-eyebrow">
            <Clock3 size={14} aria-hidden="true" /> {t('clock.serverTime')}
          </span>
          <div className="clock-time" id="relogio" aria-live="off">
            {now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            <span className="seconds">
              {now.toLocaleTimeString('pt-BR', { second: '2-digit' }).replace(/\D/g, '')}
            </span>
          </div>
          <p className="clock-date">{humanDate(toKey(now), 'pt-BR')}</p>

          <div className="clock-actions">
            <Button size="xl" onClick={() => open('punch')} data-testid="punch-button">
              <Fingerprint aria-hidden="true" />
              {t('clock.punch')}
            </Button>
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              onClick={() => open('mirror')}
            >
              {t('mirror.title')}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
          <p className="punch-hint" style={{ marginTop: 'var(--space-4)' }}>
            {t('clock.faceHint')}
          </p>
        </section>

        <div className="stack">
          <section className="today-panel" aria-labelledby="ultimo">
            <div className="panel-title">
              <h2 id="ultimo">Último registro</h2>
            </div>
            {last ? (
              <div className="stack-sm">
                <div className="punch-success">
                  <Avatar name={last.employeeName} size="lg" />
                  <div className="grow">
                    <strong>{last.employeeName}</strong>
                    <p>
                      {last.label} às <span className="numeric">{humanTime(last.at)}</span>
                    </p>
                  </div>
                  <Check size={20} aria-hidden="true" />
                </div>
                <div className="employee-footer-actions">
                  <Link to="/espelho/$employeeId" params={{ employeeId: last.employeeId }}>
                    <Button variant="secondary" block>
                      Ver espelho
                    </Button>
                  </Link>
                  <Link to="/solicitacoes/$employeeId" params={{ employeeId: last.employeeId }}>
                    <Button variant="secondary" block>
                      Solicitações
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="today-list">
                <div className="today-row" data-empty="true">
                  Seu comprovante aparece aqui depois da primeira batida.
                </div>
                <div className="today-row" data-empty="true">
                  O horário é sempre definido pelo sistema, nunca pelo aparelho.
                </div>
              </div>
            )}
          </section>

          <section className="today-panel" aria-labelledby="como-funciona">
            <div className="panel-title">
              <h2 id="como-funciona">Como funciona</h2>
              <Badge variant="muted">
                <ShieldCheck size={12} aria-hidden="true" /> Auditável
              </Badge>
            </div>
            <ol
              className="stack-sm small"
              style={{ margin: 0, paddingLeft: 18, color: 'var(--text-muted)' }}
            >
              <li>Escolha seu nome ou use o reconhecimento facial.</li>
              <li>Confirme a batida — o horário vem do servidor.</li>
              <li>Consulte o espelho e envie solicitações ao RH.</li>
            </ol>
          </section>
        </div>
      </div>

      <Modal
        open={flow !== null}
        onOpenChange={(value) => (value ? undefined : close())}
        title={
          result
            ? t('clock.doneTitle')
            : flow === 'mirror'
              ? t('mirror.title')
              : t('clock.selectEmployee')
        }
        description={
          result
            ? undefined
            : flow === 'mirror'
              ? t('mirror.subtitle')
              : 'Escolha como identificar você.'
        }
        wide
      >
        {result ? (
          <div className="stack">
            <div className="punch-success">
              <Avatar name={result.employee.name} size="lg" />
              <div className="grow">
                <strong>{result.employee.name}</strong>
                <p>
                  {result.label} · {humanTime(result.punch.at)} ·{' '}
                  {humanDate(toKey(new Date(result.punch.at)))}
                </p>
              </div>
              <Check aria-hidden="true" />
            </div>
            <p className="small muted">{t('clock.doneBody')}</p>
            <div className="dialog-footer" style={{ marginTop: 0 }}>
              <Button variant="secondary" onClick={() => setResult(null)}>
                {t('clock.close')}
              </Button>
              <Button
                onClick={() => {
                  setResult(null);
                  void navigate({
                    to: '/comprovante/$receiptId',
                    params: { receiptId: result.punch.id },
                  });
                }}
              >
                {t('clock.viewReceipt')}
              </Button>
            </div>
          </div>
        ) : selected ? (
          <div className="stack">
            <div className="punch-success">
              <Avatar name={selected.name} size="lg" />
              <div className="grow">
                <strong>{selected.name}</strong>
                <p>
                  Matrícula {selected.registration} · o horário será definido pelo sistema ao
                  confirmar.
                </p>
              </div>
            </div>
            {error && (
              <p className="small" role="alert" style={{ fontWeight: 500 }}>
                {error}
              </p>
            )}
            <div className="dialog-footer" style={{ marginTop: 0 }}>
              <Button variant="secondary" onClick={() => setSelected(null)}>
                {t('common.back')}
              </Button>
              <Button onClick={() => void confirmPunch()} disabled={createPunch.isPending}>
                {createPunch.isPending ? t('clock.punching') : t('common.confirm')}
              </Button>
            </div>
          </div>
        ) : (
          <Tabs defaultValue="name">
            <TabsList label="Formas de identificação">
              <TabsTrigger value="name">
                <span className="row" style={{ gap: 6 }}>
                  <UserRound size={14} aria-hidden="true" /> Nome
                </span>
              </TabsTrigger>
              <TabsTrigger value="face">
                <span className="row" style={{ gap: 6 }}>
                  <ScanFace size={14} aria-hidden="true" /> Rosto
                </span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="name">
              <div className="stack-sm">
                <SearchInput
                  label={t('clock.searchName')}
                  placeholder={t('clock.searchName')}
                  value={search}
                  onChange={setSearch}
                />
                {recent.length > 0 && !search && (
                  <div className="stack-sm">
                    <span className="tiny subtle">Último acesso neste aparelho</span>
                    <button
                      type="button"
                      className="employee-option employee-option-recent"
                      onClick={() => pick(recent[0]!)}
                    >
                      <Avatar name={recent[0]!.name} size="lg" />
                      <span>
                        <strong>{recent[0]!.name}</strong>
                        <span className="tiny subtle">Matrícula {recent[0]!.registration}</span>
                      </span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                )}
                {isLoading ? (
                  <div className="employee-grid-picker">
                    {Array.from({ length: 6 }, (_, index) => (
                      <div key={index} className="skeleton" style={{ height: 96 }} />
                    ))}
                  </div>
                ) : filtered.length === 0 ? (
                  <EmptyState
                    icon={<Search size={20} />}
                    title={t('clock.noResults')}
                    description="Confira a grafia ou procure pelo RH."
                  />
                ) : (
                  <div className="employee-grid-picker">
                    {filtered.map((employee) => (
                      <button
                        key={employee.id}
                        type="button"
                        className="employee-option"
                        onClick={() => pick(employee)}
                      >
                        <Avatar name={employee.name} size="lg" />
                        <span>
                          <strong>{employee.name}</strong>
                          <span className="tiny subtle">{employee.registration}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="face">
              <FacePunchTab employees={employees} onRecognized={onFaceRecognized} />
            </TabsContent>
          </Tabs>
        )}
      </Modal>

      {flow === null && lastEmployeeId && (
        <div className="row small subtle" style={{ marginTop: 'var(--space-4)' }}>
          <ShieldCheck size={14} aria-hidden="true" />
          Seus registros são imutáveis: o RH só altera com justificativa e auditoria.
        </div>
      )}
    </EmployeeLayout>
  );
}

function toKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function remember(employeeId: string) {
  try {
    localStorage.setItem(RECENT_KEY, employeeId);
  } catch {
    /* armazenamento indisponível */
  }
}
