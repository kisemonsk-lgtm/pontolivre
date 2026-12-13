import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import './styles/tokens.css';
import './styles/global.css';
import './styles/components.css';
import './styles/pages.css';
import { ThemeProvider } from './theme/ThemeProvider';
import { I18nProvider } from './lib/i18n';
import { AdapterProvider, AuthProvider } from './auth/AuthProvider';
import { ToastProvider, TooltipProvider } from './components/ui';
import { getAdapter } from './data';
import { router } from './router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

async function bootstrap() {
  const adapter = await getAdapter();
  const container = document.getElementById('root');
  if (!container) throw new Error('Elemento #root não encontrado.');
  createRoot(container).render(
    <StrictMode>
      <ThemeProvider>
        <I18nProvider>
          <AdapterProvider adapter={adapter}>
            <AuthProvider>
              <QueryClientProvider client={queryClient}>
                <TooltipProvider>
                  <ToastProvider>
                    <RouterProvider router={router} />
                  </ToastProvider>
                </TooltipProvider>
              </QueryClientProvider>
            </AuthProvider>
          </AdapterProvider>
        </I18nProvider>
      </ThemeProvider>
    </StrictMode>,
  );
}

void bootstrap();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* ambiente sem suporte ou escopo bloqueado */
    });
  });
}
