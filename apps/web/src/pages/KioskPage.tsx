import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Check, Expand, MonitorSmartphone, ScanFace, Search, ShieldCheck } from 'lucide-react';
import type { PublicEmployee, Punch } from '@pontolivre/shared';
import { humanDate, humanTime } from '@pontolivre/shared';
import { useAdapter, useAuth } from '../auth/AuthProvider';
import { useCreatePunch, usePublicEmployees, useSettings } from '../hooks/useData';
import { FacePunchTab } from '../face/FacePunchTab';
import { Avatar, Button, Modal, SearchInput } from '../components/ui';
import { fuzzyMatch } from '../lib/utils';
import { IS_DEMO } from '../data';

const DEVICE_KEY = 'pontolivre:deviceId';

export function KioskPage() {
  const { user, loading } = useAuth();
  const adapter = useAdapter();
  const { data: employees = [] } = usePublicEmployees();
  const { data: settings } = useSettings();
  const createPunch = useCreatePunch();
  const [now, setNow] = useState(() => new Date());
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [faceKey, setFaceKey] = useState(0);
  const [success, setSuccess] = useState<{ name: string; punch: Punch } | null>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const acquire = async () => {
      try {
        const wakeLock = (
          navigator as unknown as {
            wakeLock?: { request: (type: string) => Promise<{ release: () => Promise<void> }> };
          }
        ).wakeLock;
        if (wakeLock) wakeLockRef.current = await wakeLock.request('screen');
      } catch {
        /* wake lock indisponível */
      }
    };
    void acquire();
    return () => {
      void wakeLockRef.current?.release();
    };
  }, []);

  useEffect(() => {
    if (IS_DEMO || adapter.mode === 'local') {
      setAuthorized(true);
      return;
    }
    if (!user) {
      setAuthorized(false);
      return;
    }
    let deviceId = '';
    try {
      deviceId = localStorage.getItem(DEVICE_KEY) ?? '';
    } catch {
      deviceId = '';
    }
    if (!deviceId) {
      setAuthorized(false);
      return;
    }
    void adapter.devices.list().then((devices) => {
      setAuthorized(devices.some((device) => device.id === deviceId && device.authorized));
    });
  }, [adapter, user]);

  const done = (employee: PublicEmployee, punch: Punch) => {
    setSuccess({ name: employee.name, punch });
    setError('');
    window.setTimeout(() => {
      setSuccess(null);
      setFaceKey((value) => value + 1);
    }, 4200);
  };

  const currentDeviceId = (): string | undefined => {
    try {
      return localStorage.getItem(DEVICE_KEY) ?? undefined;
    } catch {
      return undefined;
    }
  };

  const punchByName = async (employee: PublicEmployee) => {
    setError('');
    try {
      const punch = await createPunch.mutateAsync({
        employeeId: employee.id,
        method: 'name',
      });
      setNameOpen(false);
      setSearch('');
      done(employee, punch);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível registrar.');
    }
  };

  const onRecognized = useCallback(
    async (employee: PublicEmployee) => {
      try {
        const punch = await createPunch.mutateAsync({
          employeeId: employee.id,
          method: 'face',
          deviceId: currentDeviceId(),
        });
        done(employee, punch);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Não foi possível registrar.');
        setFaceKey((value) => value + 1);
      }
    },

    [createPunch],
  );

  const filtered = useMemo(
    () =>
      employees.filter(
        (employee) =>
          fuzzyMatch(employee.name, search) || fuzzyMatch(employee.registration, search),
      ),
    [employees, search],
  );

  const requestFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      /* navegador pode bloquear */
    }
  };

  if (loading) {
    return <div className="kiosk-loading">Carregando quiosque…</div>;
  }

  if (!user && !IS_DEMO) {
    return (
      <div className="kiosk-locked">
        <MonitorSmartphone size={40} aria-hidden="true" />
        <h1>Quiosque não autorizado</h1>
        <p>Entre com a conta do RH neste aparelho para liberar o reconhecimento facial.</p>
        <Link to="/rh/login" className="btn btn-primary">
          Entrar como RH
        </Link>
        <Link to="/" className="small">
          Voltar ao ponto
        </Link>
      </div>
    );
  }

  return (
    <div className="kiosk">
      <header className="kiosk-top">
        <div className="row" style={{ gap: 10 }}>
          <span className="kiosk-brand">PontoLivre</span>
          <span className="kiosk-company">{settings?.companyName}</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="kiosk-status">
            <ShieldCheck size={13} /> {authorized ? 'quiosque autorizado' : 'modo demonstração'}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => void requestFullscreen()}
            aria-label="Tela cheia"
          >
            <Expand size={16} />
          </button>
        </div>
      </header>

      <main className="kiosk-main">
        <section className="kiosk-clock">
          <p className="kiosk-time">
            {now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            <span>{now.toLocaleTimeString('pt-BR', { second: '2-digit' }).replace(/\D/g, '')}</span>
          </p>
          <p className="kiosk-date">{humanDate(toKey(now))}</p>
          <p className="kiosk-hint">
            <ScanFace size={16} /> Olhe para a câmera para registrar seu ponto.
          </p>
        </section>

        <section className="kiosk-panel">
          <FacePunchTab
            key={faceKey}
            employees={employees}
            onRecognized={(employee) => void onRecognized(employee)}
            autoStart
          />
          <Button variant="secondary" onClick={() => setNameOpen(true)}>
            <Search size={16} /> Prefiro escolher meu nome
          </Button>
          {error && (
            <p className="small" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>

      <footer className="kiosk-foot">
        <span>{employees.length} pessoas cadastradas</span>
        <Link to="/rh" className="small">
          Sair do quiosque
        </Link>
      </footer>

      {success && (
        <div className="kiosk-success" role="status">
          <span className="kiosk-success-icon">
            <Check size={34} />
          </span>
          <strong>{success.name}</strong>
          <p>Ponto registrado às {humanTime(success.punch.at)}</p>
          <span className="tiny subtle">horário definido pelo servidor</span>
        </div>
      )}

      <Modal open={nameOpen} onOpenChange={setNameOpen} title="Escolher meu nome" wide>
        <div className="stack">
          <SearchInput
            label="Buscar funcionário"
            placeholder="Buscar por nome ou matrícula"
            value={search}
            onChange={setSearch}
          />
          <div className="employee-grid-picker">
            {filtered.map((employee) => (
              <button
                key={employee.id}
                type="button"
                className="employee-option"
                onClick={() => void punchByName(employee)}
                disabled={createPunch.isPending}
              >
                <Avatar name={employee.name} size="lg" />
                <span>
                  <strong>{employee.name}</strong>
                  <span className="tiny subtle">{employee.registration}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}

function toKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
