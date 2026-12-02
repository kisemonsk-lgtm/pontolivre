import { Link, createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { AppShell } from './components/AppShell';
import { HrLayout } from './components/HrLayout';
import { EmployeeHome } from './pages/employee/EmployeeHome';
import { EmployeeMirrorPage } from './pages/employee/EmployeeMirrorPage';
import { EmployeeRequestsPage } from './pages/employee/EmployeeRequestsPage';
import { ReceiptPage } from './pages/employee/ReceiptPage';
import { HrLoginPage } from './pages/hr/LoginPage';
import { DashboardPage } from './pages/hr/DashboardPage';
import { EmployeesPage } from './pages/hr/EmployeesPage';
import { EmployeeDetailPage } from './pages/hr/EmployeeDetailPage';
import { HrRequestsPage } from './pages/hr/RequestsPage';
import { HrMirrorPage } from './pages/hr/MirrorPage';
import { SchedulesPage } from './pages/hr/SchedulesPage';
import { HolidaysPage } from './pages/hr/HolidaysPage';
import { ReportsPage } from './pages/hr/ReportsPage';
import { AuditPage } from './pages/hr/AuditPage';
import { DevicesPage } from './pages/hr/DevicesPage';
import { UsersPage } from './pages/hr/UsersPage';
import { SettingsPage } from './pages/hr/SettingsPage';
import { LgpdPage } from './pages/hr/LgpdPage';
import { KioskPage } from './pages/KioskPage';

function NotFoundPage() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', padding: 24, textAlign: 'center' }}>
      <div className="stack" style={{ alignItems: 'center' }}>
        <span className="kbd">404</span>
        <h1 style={{ fontSize: 'var(--text-2xl)' }}>Página não encontrada</h1>
        <p className="muted small">O endereço existe, mas o conteúdo não.</p>
        <Link to="/" className="btn btn-secondary">Voltar ao ponto</Link>
      </div>
    </div>
  );
}

const rootRoute = createRootRoute({
  component: AppShell,
  notFoundComponent: NotFoundPage,
});

const employeeHomeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: EmployeeHome,
});

const employeeMirrorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/espelho/$employeeId',
  component: EmployeeMirrorPage,
});

const employeeRequestsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/solicitacoes/$employeeId',
  component: EmployeeRequestsPage,
});

const receiptRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/comprovante/$receiptId',
  component: ReceiptPage,
});

const kioskRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/quiosque',
  component: KioskPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rh/login',
  component: HrLoginPage,
});

const hrRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rh',
  component: HrLayout,
});

const dashboardRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: '/',
  component: DashboardPage,
});

const employeesRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'funcionarios',
  component: EmployeesPage,
});

const employeeDetailRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'funcionarios/$employeeId',
  component: EmployeeDetailPage,
});

const hrRequestsRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'solicitacoes',
  component: HrRequestsPage,
});

const mirrorRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'espelho',
  component: HrMirrorPage,
});

const schedulesRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'jornadas',
  component: SchedulesPage,
});

const holidaysRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'feriados',
  component: HolidaysPage,
});

const reportsRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'relatorios',
  component: ReportsPage,
});

const auditRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'auditoria',
  component: AuditPage,
});

const devicesRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'dispositivos',
  component: DevicesPage,
});

const usersRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'usuarios',
  component: UsersPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'configuracoes',
  component: SettingsPage,
});

const lgpdRoute = createRoute({
  getParentRoute: () => hrRoute,
  path: 'lgpd',
  component: LgpdPage,
});

const routeTree = rootRoute.addChildren([
  employeeHomeRoute,
  employeeMirrorRoute,
  employeeRequestsRoute,
  receiptRoute,
  kioskRoute,
  loginRoute,
  hrRoute.addChildren([
    dashboardRoute,
    employeesRoute,
    employeeDetailRoute,
    hrRequestsRoute,
    mirrorRoute,
    schedulesRoute,
    holidaysRoute,
    reportsRoute,
    auditRoute,
    devicesRoute,
    usersRoute,
    settingsRoute,
    lgpdRoute,
  ]),
]);

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const router = createRouter({
  routeTree,
  basepath: base || undefined,
  defaultPreload: 'intent',
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
