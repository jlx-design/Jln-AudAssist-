import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { auth } from '../lib/neon';

interface User { id: string; email: string; name?: string | null }
interface AuthState {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

function errMsg(e: unknown, fallback: string) {
  const err = (e as { error?: { message?: string } })?.error;
  return err?.message ?? (e instanceof Error ? e.message : fallback);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { data } = await auth.getSession();
    const u = data?.user as User | undefined;
    setUser(u ? { id: u.id, email: u.email, name: u.name } : null);
  }, []);

  useEffect(() => { refresh().finally(() => setLoading(false)); }, [refresh]);

  const signIn = async (email: string, password: string) => {
    const res = await auth.signIn.email({ email, password });
    if (res?.error) throw new Error(errMsg(res, 'Sign-in failed'));
    await refresh();
  };
  const signUp = async (name: string, email: string, password: string) => {
    const res = await auth.signUp.email({ name, email, password });
    if (res?.error) throw new Error(errMsg(res, 'Sign-up failed'));
    await refresh();
  };
  const signOut = async () => { await auth.signOut(); setUser(null); };

  return <Ctx.Provider value={{ user, loading, signIn, signUp, signOut }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
