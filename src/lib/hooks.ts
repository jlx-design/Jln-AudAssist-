import { useCallback, useEffect, useState } from 'react';
import { db } from './neon';
import type { SocialAccount } from './types';

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const reload = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await run()); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setLoading(false); }
  }, [run]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

export function useSocialAccounts() {
  return useAsync(async () => {
    const { data, error } = await db.from('social_accounts').select('*').order('created_at');
    if (error) throw new Error(error.message);
    return (data ?? []) as SocialAccount[];
  });
}
