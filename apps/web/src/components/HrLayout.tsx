import { Link, Navigate, Outlet } from '@tanstack/react-router';
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Clock3,
  Cog,
  Fingerprint,
  LayoutDashboard,
  LogOut,
  MonitorSmartphone,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { Avatar, Skeleton } from './ui';
import { IS_DEMO } from '../data';

const groups = [
  {
    label: 'Operação',
    items: [
      { to: '/rh', label: 'Visão geral', icon: LayoutDashboard, exact: true },
      { to: '/rh/funcionarios', label: 'Funcionários', icon: Users },
      { to: '/rh/solicitacoes', label: 'Solicitações', icon: ClipboardList },
      { to: '/rh/espelho', label: 'Espelho de ponto', icon: Clock3 },
    ],
  },
  {
    label: 'Configuração',
    items: [
      { to: '/rh/jornadas', label: 'Jornadas', icon: Clock3 },
      { to: '/rh/feriados', label: 'Feriados', icon: CalendarDays },
      { to: '/rh/dispositivos', label: 'Quiosques', icon: MonitorSmartphone },
    ],
  },
  {
    label: 'Gestão',
    items: [
      { to: '/rh/relatorios', label: 'Relatórios', icon: BarChart3 },
      { to: '/rh/auditoria', label: 'Auditoria', icon: ScrollText },
      { to: '/rh/usuarios', label: 'Usuários do RH', icon: ShieldCheck },
      { to: '/rh/lgpd', label: 'LGPD', icon: Fingerprint },
      { to: '/rh/configuracoes', label: 'Configurações', icon: Cog },
    ],
  },
];

export function HrLayout() {
  const { user, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="hr-shell">
        <aside className="hr-sidebar" aria-hidden="true">
          <Skeleton height={14} width="60%" />
          <Skeleton height={36} />
          <Skeleton height={36} />
          <Skeleton height={36} />
        </aside>
        <div className="hr-content">
          <Skeleton height={32} width="40%" />
          <div style={{ height: 24 }} />
          <div className="grid-4">
            <Skeleton height={120} />
            <Skeleton height={120} />
            <Skeleton height={120} />
            <Skeleton height={120} />
          </div>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/rh/login" replace />;

  return (
    <div className="hr-shell">
      <aside className="hr-sidebar" aria-label="Navegação do RH">
        {groups.map((group) => (
          <nav className="hr-nav" key={group.label} aria-label={group.label}>
            <span className="hr-nav-label">{group.label}</span>
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  activeOptions={{ exact: item.exact ?? false }}
                  activeProps={{ 'aria-current': 'page' }}
                >
                  <Icon aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        ))}

        <div style={{ marginTop: 'auto' }} className="stack-sm">
          {IS_DEMO && (
            <p className="tiny subtle" style={{ padding: '0 12px' }}>
              Demonstração — dados fictícios
            </p>
          )}
          <div className="row" style={{ padding: '8px 6px' }}>
            <Avatar name={user.name} size="sm" />
            <div className="grow">
              <div className="small" style={{ fontWeight: 600, lineHeight: 1.2 }}>
                {user.name}
              </div>
              <div className="tiny subtle">{user.role === 'admin' ? 'Administrador' : 'Assistente'}</div>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => void signOut()}
              aria-label="Sair"
              title="Sair"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="hr-content">
        <Outlet />
      </main>
    </div>
  );
}

export { PageTitle } from './AppShell';

