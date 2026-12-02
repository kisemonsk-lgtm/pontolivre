import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Clock3,
  Cog,
  Fingerprint,
  LayoutDashboard,
  MonitorSmartphone,
  ScrollText,
  ShieldCheck,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { cn } from '../lib/utils';

interface Command {
  label: string;
  path: string;
  group: string;
  icon: LucideIcon;
  public?: boolean;
}

const commands: Command[] = [
  { label: 'Bater ponto', path: '/', group: 'Funcionário', icon: Clock3, public: true },
  { label: 'Espelho de ponto', path: '/rh/espelho', group: 'RH', icon: ClipboardList },
  { label: 'Painel', path: '/rh', group: 'RH', icon: LayoutDashboard },
  { label: 'Funcionários', path: '/rh/funcionarios', group: 'RH', icon: Users },
  { label: 'Solicitações', path: '/rh/solicitacoes', group: 'RH', icon: ClipboardList },
  { label: 'Jornadas', path: '/rh/jornadas', group: 'RH', icon: Clock3 },
  { label: 'Feriados', path: '/rh/feriados', group: 'RH', icon: CalendarDays },
  { label: 'Relatórios', path: '/rh/relatorios', group: 'RH', icon: BarChart3 },
  { label: 'Dispositivos', path: '/rh/dispositivos', group: 'RH', icon: MonitorSmartphone },
  { label: 'Auditoria', path: '/rh/auditoria', group: 'RH', icon: ScrollText },
  { label: 'Usuários do RH', path: '/rh/usuarios', group: 'RH', icon: ShieldCheck },
  { label: 'Configurações', path: '/rh/configuracoes', group: 'RH', icon: Cog },
  { label: 'LGPD e privacidade', path: '/rh/lgpd', group: 'RH', icon: Fingerprint },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return commands.filter((command) => {
      if (!user && !command.public) return false;
      if (!term) return true;
      return (
        command.label.toLowerCase().includes(term) || command.group.toLowerCase().includes(term)
      );
    });
  }, [query, user]);

  if (!open) return null;

  const go = (command: Command | undefined) => {
    if (!command) return;
    setOpen(false);
    void navigate({ to: command.path });
  };

  return (
    <div
      className="command-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Paleta de comandos"
    >
      <div className="command">
        <input
          ref={inputRef}
          className="command-input"
          placeholder="Ir para… (Ctrl+K)"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActive((current) => Math.min(current + 1, filtered.length - 1));
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((current) => Math.max(current - 1, 0));
            }
            if (event.key === 'Enter') {
              event.preventDefault();
              go(filtered[active]);
            }
          }}
          aria-label="Buscar comando"
          aria-controls="command-results"
          aria-activedescendant={filtered[active] ? `command-${active}` : undefined}
        />
        <ul className="command-list" id="command-results" role="listbox">
          {filtered.length === 0 && <li className="command-empty">Nada encontrado.</li>}
          {filtered.map((command, index) => {
            const Icon = command.icon;
            return (
              <li
                key={command.path}
                id={`command-${index}`}
                role="option"
                aria-selected={index === active}
                data-active={index === active}
                className="command-item"
                onMouseEnter={() => setActive(index)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    go(command);
                  }
                }}
                onClick={() => go(command)}
              >
                <Icon aria-hidden="true" />
                <span>{command.label}</span>
                <span className="command-group">{command.group}</span>
              </li>
            );
          })}
        </ul>
        <div
          className="row-between tiny subtle"
          style={{ padding: '10px 16px', borderTop: '1px solid var(--border)' }}
        >
          <span>Enter para abrir</span>
          <span className="row" style={{ gap: 4 }}>
            <span className="kbd">Ctrl</span>
            <span className="kbd">K</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function CommandTrigger({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={cn('icon-btn', className)}
      aria-label="Abrir paleta de comandos"
      title="Paleta de comandos (Ctrl+K)"
      onClick={() =>
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
      }
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    </button>
  );
}
