import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { Globe2, Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme/ThemeProvider';
import { useI18n } from '../lib/i18n';
import { IS_DEMO } from '../data';
import { LogoMark, Wordmark } from './Logo';
import { CommandPalette, CommandTrigger } from './CommandPalette';
import { OfflineBanner } from './OfflineBanner';
import { Badge, Tooltip } from './ui';
import { cn } from '../lib/utils';

export function AppShell() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isHr = pathname.startsWith('/rh');
  const { theme, toggle } = useTheme();
  const { t, language, setLanguage } = useI18n();

  return (
    <div className="app">
      <a className="skip-link" href="#conteudo">
        {t('nav.skip')}
      </a>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="PontoLivre — início">
          <LogoMark />
          <Wordmark />
        </Link>

        <nav className="tab-switch" aria-label="Áreas do sistema" style={{ marginLeft: 8 }}>
          <Link to="/" aria-current={!isHr ? 'page' : undefined}>
            {t('nav.employee')}
          </Link>
          <Link to="/rh" aria-current={isHr ? 'page' : undefined}>
            {t('nav.hr')}
          </Link>
        </nav>

        <div className="topbar-spacer" />

        {IS_DEMO && (
          <Badge variant="dashed" className="no-print">
            {t('common.demo')}
          </Badge>
        )}

        <div className="row no-print" style={{ gap: 6 }}>
          <Tooltip label={t('lang.toggle')}>
            <button
              type="button"
              className="icon-btn"
              aria-label={t('lang.toggle')}
              onClick={() => setLanguage(language === 'pt-BR' ? 'en' : 'pt-BR')}
            >
              <Globe2 size={17} aria-hidden="true" />
              <span className="sr-only">{language}</span>
            </button>
          </Tooltip>
          <Tooltip label={t('theme.toggle')}>
            <button
              type="button"
              className="icon-btn"
              aria-label={t('theme.toggle')}
              onClick={toggle}
            >
              {theme === 'dark' ? (
                <Sun size={17} aria-hidden="true" />
              ) : (
                <Moon size={17} aria-hidden="true" />
              )}
            </button>
          </Tooltip>
          <CommandTrigger />
        </div>
      </header>

      <OfflineBanner />

      <div id="conteudo" style={{ display: 'contents' }}>
        <Outlet />
      </div>

      <CommandPalette />
    </div>
  );
}

export function EmployeeLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="employee-main">
      {children}
      <footer
        className="row-between small subtle"
        style={{ marginTop: 'var(--space-7)', flexWrap: 'wrap', gap: 12 }}
      >
        <span>PontoLivre · software livre sob licença MIT</span>
        <Link to="/rh/login" className="small">
          Área do RH
        </Link>
      </footer>
    </main>
  );
}

export function PageTitle({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="hr-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="hr-actions">{actions}</div>}
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
  actions,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('row-between', className)} style={{ marginBottom: 'var(--space-4)' }}>
      <div>
        <h2 className="card-title">{title}</h2>
        {subtitle && <p className="card-subtitle">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}
