import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { HrUser } from '@pontolivre/shared';
import type { DataAdapter, SetupInput } from '../data/types';

const AdapterContext = createContext<DataAdapter | null>(null);

export function AdapterProvider({ adapter, children }: { adapter: DataAdapter; children: ReactNode }) {
  return <AdapterContext.Provider value={adapter}>{children}</AdapterContext.Provider>;
}

export function useAdapter(): DataAdapter {
  const adapter = useContext(AdapterContext);
  if (!adapter) throw new Error('useAdapter precisa estar dentro de AdapterProvider');
  return adapter;
}

interface AuthContextValue {
  user: HrUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setup: (input: SetupInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const adapter = useAdapter();
  const [user, setUser] = useState<HrUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = adapter.auth.onAuthChange((next) => {
      setUser(next);
      setLoading(false);
    });
    return unsubscribe;
  }, [adapter]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const next = await adapter.auth.signIn(email, password);
      setUser(next);
    },
    [adapter],
  );

  const signOut = useCallback(async () => {
    await adapter.auth.signOut();
    setUser(null);
  }, [adapter]);

  const setup = useCallback(
    async (input: SetupInput) => {
      await adapter.auth.setupAdmin(input);
      const next = await adapter.auth.getCurrentUser();
      setUser(next);
    },
    [adapter],
  );

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, setup }),
    [user, loading, signIn, signOut, setup],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth precisa estar dentro de AuthProvider');
  return context;
}
