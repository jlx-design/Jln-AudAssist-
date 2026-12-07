/**
 * JLn AudAssist API: a Neon Function (Node 24, Fetch handler).
 *
 * Responsibilities that must not run in the browser:
 *  - presigned upload / view URLs for the private "campaign-assets" bucket
 *  - AI caption generation and the marketing assistant (API keys stay here)
 *  - social OAuth (tokens stored in private.social_tokens, never sent to the client)
 *  - the publishing queue with status tracking and retries
 *  - the public website-enquiry webhook
 *
 * Neon injects DATABASE_URL, NEON_AUTH_*, AWS_* (object storage) and NEON_AI_GATEWAY_* at runtime.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { generateCaptions, assistantReply, aiConfigured } from './ai';
import { integrationStatus, oauthStart, oauthCallback } from './oauth';
import { publishPosts } from './publish';
import { publicRoute } from './public';
import { env, sql, BUCKET, s3, HttpError, activity, refreshCampaignStatus } from './shared';

const jwks = env.NEON_AUTH_JWKS_URL ? createRemoteJWKSet(new URL(env.NEON_AUTH_JWKS_URL)) : null;
const issuer = env.NEON_AUTH_BASE_URL ? new URL(env.NEON_AUTH_BASE_URL).origin : undefined;
const ALLOWED = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const ok = !ALLOWED.length || ALLOWED.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin || '*' : ALLOWED[0] ?? '',
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  };
}

async function userId(req: Request): Promise<string> {
  const h = req.headers.get('authorization');
  if (!h?.toLowerCase().startsWith('bearer ') || !jwks) throw new HttpError(401, 'Sign in required');
  try {
    const { payload } = await jwtVerify(h.slice(7), jwks, { issuer });
    if (!payload.sub) throw new Error('no sub');
    return payload.sub;
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }
}

const safeName = (n: string) => n.normalize('NFKD').replace(/[^\w.\-]+/g, '_').slice(-120);
const MAX_UPLOAD = 1024 * 1024 * 1024;

async function body<T>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new HttpError(400, 'Invalid JSON body'); }
}

async function route(req: Request, url: URL): Promise<Response | unknown> {
  const p = url.pathname.replace(/\/+$/, '') || '/';

  if (p === '/' || p === '/health') return { ok: true, service: 'jln-audassist-api', ai: aiConfigured() };

  // ---- Public endpoints (own authentication) ----
  if (p.startsWith('/oauth/callback/')) return oauthCallback(req, url, p.split('/')[3]);
  if (p === '/leads/webhook' && req.method === 'POST') return leadWebhook(req, url);
  if (p.startsWith('/public/')) return publicRoute(req, p);
  if (p.startsWith('/cron/publish/')) {
    // Neon triggers can't send query strings, so the secret is the last path segment.
    if (!env.CRON_SECRET || p.slice('/cron/publish/'.length) !== env.CRON_SECRET) throw new HttpError(401, 'Unauthorized');
    const due = (await sql`select id from public.scheduled_posts where status = 'scheduled' and scheduled_at <= now() order by scheduled_at limit 25`) as { id: string }[];
    return { processed: (await publishPosts(due.map((d) => d.id), null)).length };
  }

  // ---- Signed-in endpoints ----
  const uid = await userId(req);

  if (p === '/uploads/sign' && req.method === 'POST') {
    const b = await body<{ fileName: string; mimeType: string; size: number; campaignId: string }>(req);
    if (!b.fileName || !b.campaignId) throw new HttpError(400, 'fileName and campaignId are required');
    if (b.size > MAX_UPLOAD) throw new HttpError(413, 'Files must be 1 GB or smaller');
    const own = await sql`select 1 from public.campaigns where id = ${b.campaignId} and user_id = ${uid}`;
    if (!own.length) throw new HttpError(404, 'Campaign not found');
    const key = `${uid}/${b.campaignId}/${crypto.randomUUID()}-${safeName(b.fileName)}`;
    const signed = await getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: b.mimeType }), { expiresIn: 3600 });
    return { url: signed, key };
  }

  if (p === '/assets/view' && req.method === 'POST') {
    const { keys } = await body<{ keys: string[] }>(req);
    const urls: Record<string, string> = {};
    for (const k of (keys ?? []).slice(0, 100)) {
      if (!k.startsWith(`${uid}/`)) continue; // only the caller's own files
      urls[k] = await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: k }), { expiresIn: 3600 });
    }
    return { urls };
  }

  if (p === '/captions/generate' && req.method === 'POST') return { captions: await generateCaptions(await body(req)) };
  if (p === '/assistant' && req.method === 'POST') return { reply: await assistantReply(await body(req)) };

  if (p === '/integrations/status') return { integrations: integrationStatus() };
  if (p === '/oauth/start' && req.method === 'POST') return oauthStart(uid, await body(req));

  if (p === '/posts/publish' && req.method === 'POST') {
    const { ids } = await body<{ ids: string[] }>(req);
    return { results: await publishPosts((ids ?? []).slice(0, 20), uid) };
  }

  if (p === '/posts/mark-manual' && req.method === 'POST') {
    const b = await body<{ id: string; url?: string | null }>(req);
    const link = b.url && /^https?:\/\//.test(b.url) ? b.url : null;
    const rows = await sql`update public.scheduled_posts
      set status = 'published', published_at = now(), external_url = ${link}, last_error = 'Published manually by you.'
      where id = ${b.id} and user_id = ${uid} and status in ('manual_required','scheduled','draft','failed') returning campaign_id`;
    if (!rows.length) throw new HttpError(404, 'Post not found or already published');
    await refreshCampaignStatus(rows[0].campaign_id as string);
    return { ok: true };
  }

  throw new HttpError(404, 'Not found');
}

async function leadWebhook(req: Request, url: URL) {
  const key = url.searchParams.get('key') ?? '';
  const forms = await sql`select user_id, property_id, campaign_id from public.lead_forms where form_key = ${key}`;
  if (!forms.length) throw new HttpError(404, 'Unknown form');
  const f = forms[0] as { user_id: string; property_id: string | null; campaign_id: string | null };
  const b = await body<Record<string, string>>(req);
  const name = (b.name ?? '').toString().trim().slice(0, 200);
  if (!name) throw new HttpError(400, 'Name is required');
  if (b.website) return { ok: true }; // honeypot
  const consent = ['yes', 'true', 'on', '1'].includes(String(b.consent ?? '').toLowerCase());
  await sql`insert into public.leads (user_id, name, email, phone, message, source, consent, property_id, campaign_id)
    values (${f.user_id}, ${name}, ${(b.email ?? '').slice(0, 200) || null}, ${(b.phone ?? '').slice(0, 50) || null},
            ${(b.message ?? '').slice(0, 4000) || null}, 'website', ${consent}, ${f.property_id}, ${f.campaign_id})`;
  await activity(f.user_id, 'lead', `New website enquiry from ${name}`, f.campaign_id);
  return { ok: true };
}

const handler = {
  async fetch(req: Request): Promise<Response> {
    const headers = cors(req);
    if (/^\/(leads\/webhook|public\/)/.test(new URL(req.url).pathname)) headers['Access-Control-Allow-Origin'] = '*';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url = new URL(req.url);
    try {
      const out = await route(req, url);
      if (out instanceof Response) {
        Object.entries(headers).forEach(([k, v]) => out.headers.set(k, v));
        return out;
      }
      return Response.json(out, { headers });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      const message = e instanceof Error ? e.message : 'Server error';
      // The public webhook accepts any origin
      if (/^\/(leads\/webhook|public\/)/.test(url.pathname)) headers['Access-Control-Allow-Origin'] = '*';
      return Response.json({ error: status === 500 ? `Server error: ${message}` : message }, { status, headers });
    }
  },
};

export default handler;
