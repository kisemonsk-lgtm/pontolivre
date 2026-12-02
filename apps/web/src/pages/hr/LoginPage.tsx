import { useState } from 'react';
import { Link, Navigate, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { loginSchema } from '@pontolivre/shared';
import { useAuth } from '../../auth/AuthProvider';
import { useAdapter } from '../../auth/AuthProvider';
import { Button, Field, InfoNote, Input } from '../../components/ui';
import { IS_DEMO } from '../../data';
import { LogoMark, Wordmark } from '../../components/Logo';

export function HrLoginPage() {
  const { user, signIn, setup } = useAuth();
  const adapter = useAdapter();
  const navigate = useNavigate();
  const setupQuery = useQuery({ queryKey: ['setup-needed'], queryFn: () => adapter.auth.setupNeeded() });

  const [email, setEmail] = useState(IS_DEMO ? 'rh@pontolivre.demo' : '');
  const [password, setPassword] = useState(IS_DEMO ? 'demo1234' : '');
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/rh" replace />;

  const isSetup = setupQuery.data === true;

  const submit = async () => {
    setError('');
    if (isSetup) {
      if (name.trim().length < 3) {
        setError('Informe seu nome completo.');
        return;
      }
      const parsed = loginSchema.safeParse({ email, password });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Confira os dados.');
        return;
      }
      if (password !== confirm) {
        setError('As senhas não conferem.');
        return;
      }
      setBusy(true);
      try {
        await setup({ name, email, password });
        void navigate({ to: '/rh' });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Não foi possível concluir a configuração.');
      } finally {
        setBusy(false);
      }
      return;
    }

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password);
      void navigate({ to: '/rh' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'E-mail ou senha incorretos.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <div className="row" style={{ marginBottom: 24 }}>
          <Link to="/" className="brand">
            <LogoMark size={30} />
            <Wordmark />
          </Link>
        </div>

        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <Lock size={17} aria-hidden="true" />
          <h1 style={{ fontSize: 'var(--text-2xl)' }}>{isSetup ? 'Configuração inicial' : 'Acesso do RH'}</h1>
        </div>
        <p className="muted small" style={{ marginBottom: 24 }}>
          {isSetup
            ? 'Crie a primeira conta de administrador. Depois, ela cadastra o restante da equipe.'
            : 'Área restrita à equipe de recursos humanos.'}
        </p>

        {setupQuery.isLoading ? (
          <div className="stack">
            <div className="skeleton" style={{ height: 42 }} />
            <div className="skeleton" style={{ height: 42 }} />
            <div className="skeleton" style={{ height: 42 }} />
          </div>
        ) : (
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            {isSetup && (
              <Field label="Nome completo" htmlFor="setup-name">
                <Input
                  id="setup-name"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Como você será identificado"
                />
              </Field>
            )}
            <Field label="E-mail" htmlFor="login-email">
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="rh@suaempresa.com.br"
              />
            </Field>
            <Field label="Senha" htmlFor="login-password" hint={isSetup ? 'Mínimo de 8 caracteres.' : undefined}>
              <Input
                id="login-password"
                type="password"
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
              />
            </Field>
            {isSetup && (
              <Field label="Confirmar senha" htmlFor="login-confirm">
                <Input
                  id="login-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  placeholder="••••••••"
                />
              </Field>
            )}

            {error && (
              <p className="small" role="alert" style={{ fontWeight: 550 }}>
                {error}
              </p>
            )}

            <Button type="submit" size="lg" block disabled={busy}>
              {busy ? 'Aguarde…' : isSetup ? 'Criar administrador' : 'Entrar'}
              {!busy && <LogIn size={17} aria-hidden="true" />}
            </Button>
          </form>
        )}

        {IS_DEMO && !isSetup && (
          <div className="demo-credentials">
            <strong>Contas da demonstração</strong>
            <span>Administradora: rh@pontolivre.demo · demo1234</span>
            <span>Assistente: assistente@pontolivre.demo · demo1234</span>
          </div>
        )}

        {isSetup && (
          <div style={{ marginTop: 16 }}>
            <InfoNote>
              A configuração inicial é liberada apenas uma vez. Em produção, conclua-a imediatamente após
              publicar e depois bloqueie o bootstrap nas regras do Firestore (veja docs/FIREBASE.md).
            </InfoNote>
          </div>
        )}

        <div className="row-between" style={{ marginTop: 24 }}>
          <Link to="/" className="small row" style={{ gap: 6 }}>
            <ArrowLeft size={14} /> Voltar para o ponto
          </Link>
          <span className="tiny subtle row" style={{ gap: 4 }}>
            <ShieldCheck size={12} /> conexão protegida
          </span>
        </div>
      </div>
    </main>
  );
}
