import { createClient } from '@neon/neon-js';

const NEON_URL = import.meta.env.VITE_NEON_URL as string;
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

if (!NEON_URL) console.error('VITE_NEON_URL is not set');

// One client for Managed Better Auth (sign-in) and the Data API (RLS-protected tables).
export const neon = createClient(NEON_URL);
export const db = neon;
export const auth = neon.auth;

export async function getToken(): Promise<string | null> {
  const { data } = await auth.getSession();
  return (data?.session as { token?: string } | undefined)?.token ?? null;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Calls the JLn AudAssist server function with the signed-in user's JWT. */
export async function api<T = unknown>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  if (!API_URL) throw new ApiError('The server function URL (VITE_API_URL) is not configured.', 0);
  const token = await getToken();
  if (!token) throw new ApiError('You are signed out. Please sign in again.', 401);
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: unknown = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!res.ok) {
    const msg = (json as { error?: string } | null)?.error ?? (text || res.statusText);
    throw new ApiError(msg, res.status);
  }
  return json as T;
}

/** Throws a readable error from a Data API result. */
export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function logActivity(kind: string, message: string, campaign_id?: string | null) {
  await db.from('activity_log').insert({ kind, message, campaign_id: campaign_id ?? null });
}
