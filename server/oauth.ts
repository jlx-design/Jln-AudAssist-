import { env, sql, HttpError, activity } from './shared';

const GRAPH = `https://graph.facebook.com/${env.META_GRAPH_VERSION ?? 'v23.0'}`;

interface ProviderDef {
  idEnv: string;
  secretEnv: string;
  authorize: (clientId: string, redirect: string, state: string) => string;
}

const META_FB_SCOPES = 'pages_show_list,pages_read_engagement,pages_manage_posts,business_management';
const META_IG_SCOPES = `${META_FB_SCOPES},instagram_basic,instagram_content_publish`;

const PROVIDERS: Record<string, ProviderDef | null> = {
  facebook: {
    idEnv: 'META_APP_ID', secretEnv: 'META_APP_SECRET',
    authorize: (id, r, s) => `https://www.facebook.com/${env.META_GRAPH_VERSION ?? 'v23.0'}/dialog/oauth?client_id=${id}&redirect_uri=${encodeURIComponent(r)}&state=${s}&scope=${META_FB_SCOPES}&response_type=code`,
  },
  instagram: {
    idEnv: 'META_APP_ID', secretEnv: 'META_APP_SECRET',
    authorize: (id, r, s) => `https://www.facebook.com/${env.META_GRAPH_VERSION ?? 'v23.0'}/dialog/oauth?client_id=${id}&redirect_uri=${encodeURIComponent(r)}&state=${s}&scope=${META_IG_SCOPES}&response_type=code`,
  },
  tiktok: {
    idEnv: 'TIKTOK_CLIENT_KEY', secretEnv: 'TIKTOK_CLIENT_SECRET',
    authorize: (id, r, s) => `https://www.tiktok.com/v2/auth/authorize/?client_key=${id}&redirect_uri=${encodeURIComponent(r)}&state=${s}&scope=user.info.basic,video.publish&response_type=code`,
  },
  youtube: {
    idEnv: 'GOOGLE_CLIENT_ID', secretEnv: 'GOOGLE_CLIENT_SECRET',
    authorize: (id, r, s) => `https://accounts.google.com/o/oauth2/v2/auth?client_id=${id}&redirect_uri=${encodeURIComponent(r)}&state=${s}&response_type=code&access_type=offline&prompt=consent&scope=${encodeURIComponent('https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly')}`,
  },
  linkedin: {
    idEnv: 'LINKEDIN_CLIENT_ID', secretEnv: 'LINKEDIN_CLIENT_SECRET',
    authorize: (id, r, s) => `https://www.linkedin.com/oauth/v2/authorization?client_id=${id}&redirect_uri=${encodeURIComponent(r)}&state=${s}&response_type=code&scope=${encodeURIComponent('w_organization_social r_organization_admin')}`,
  },
  whatsapp: null, // WhatsApp Cloud API is set up through Meta Business, not a user OAuth flow
};

const redirectUri = (platform: string) => `${(env.PUBLIC_API_URL ?? '').replace(/\/$/, '')}/oauth/callback/${platform}`;

export function integrationStatus() {
  return Object.entries(PROVIDERS).map(([platform, def]) => {
    if (!def) return { platform, configured: false, missing: ['WhatsApp Business Cloud API (Phase 2)'] };
    const missing = [def.idEnv, def.secretEnv, 'PUBLIC_API_URL'].filter((k) => !env[k]);
    return { platform, configured: missing.length === 0, missing };
  });
}

export async function oauthStart(uid: string, b: { platform: string; returnTo?: string }) {
  const def = PROVIDERS[b.platform];
  const st = integrationStatus().find((x) => x.platform === b.platform);
  if (!def || !st?.configured) {
    throw new HttpError(501, `${b.platform} can't be connected yet: the platform developer app isn't configured on the server${st?.missing.length ? ` (missing ${st.missing.join(', ')})` : ''}.`);
  }
  const state = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
  const returnTo = b.returnTo && /^https?:\/\//.test(b.returnTo) ? b.returnTo : null;
  await sql`delete from private.oauth_states where created_at < now() - interval '1 hour'`;
  await sql`insert into private.oauth_states (state, user_id, platform, return_to) values (${state}, ${uid}, ${b.platform}, ${returnTo})`;
  return { url: def.authorize(env[def.idEnv]!, redirectUri(b.platform), state) };
}

function back(returnTo: string | null, params: Record<string, string>) {
  const base = returnTo ?? env.APP_URL ?? '/';
  const sep = base.includes('?') ? '&' : '?';
  return Response.redirect(`${base}${sep}${new URLSearchParams(params)}`, 302);
}

async function getJson(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const j = (await r.json().catch(() => ({}))) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!r.ok || j.error) throw new Error(j.error?.message ?? j.error_description ?? j.message ?? `HTTP ${r.status}`);
  return j;
}

async function saveAccount(uid: string, platform: string, externalId: string, name: string, scopes: string[], token: string, refresh: string | null, expiresAt: Date | null) {
  const rows = await sql`insert into public.social_accounts (user_id, platform, account_name, external_id, status, scopes, connected_at, expires_at, last_error)
    values (${uid}, ${platform}, ${name}, ${externalId}, 'connected', ${scopes}, now(), ${expiresAt}, null)
    on conflict (user_id, platform, external_id) do update set account_name = excluded.account_name, status = 'connected',
      scopes = excluded.scopes, connected_at = now(), expires_at = excluded.expires_at, last_error = null
    returning id`;
  const id = rows[0].id as string;
  await sql`insert into private.social_tokens (social_account_id, access_token, refresh_token, expires_at, updated_at)
    values (${id}, ${token}, ${refresh}, ${expiresAt}, now())
    on conflict (social_account_id) do update set access_token = excluded.access_token,
      refresh_token = coalesce(excluded.refresh_token, private.social_tokens.refresh_token), expires_at = excluded.expires_at, updated_at = now()`;
  return id;
}

export async function oauthCallback(_req: Request, url: URL, platform: string): Promise<Response> {
  const state = url.searchParams.get('state') ?? '';
  const rows = await sql`delete from private.oauth_states where state = ${state} and created_at > now() - interval '15 minutes' returning user_id, platform, return_to`;
  if (!rows.length) return back(null, { error: 'This connection link expired. Please try connecting again.' });
  const { user_id: uid, return_to: returnTo } = rows[0] as { user_id: string; return_to: string | null };
  if (rows[0].platform !== platform) return back(returnTo, { error: 'Connection mismatch. Please try again.' });
  const err = url.searchParams.get('error_description') ?? url.searchParams.get('error');
  if (err) return back(returnTo, { error: `Authorization was not completed: ${err}` });
  const code = url.searchParams.get('code');
  if (!code) return back(returnTo, { error: 'No authorization code was returned.' });

  try {
    const names: string[] = [];
    if (platform === 'facebook' || platform === 'instagram') {
      const short = await getJson(`${GRAPH}/oauth/access_token?client_id=${env.META_APP_ID}&client_secret=${env.META_APP_SECRET}&redirect_uri=${encodeURIComponent(redirectUri(platform))}&code=${code}`);
      const long = await getJson(`${GRAPH}/oauth/access_token?grant_type=fb_exchange_token&client_id=${env.META_APP_ID}&client_secret=${env.META_APP_SECRET}&fb_exchange_token=${short.access_token}`);
      const perms = await getJson(`${GRAPH}/me/permissions?access_token=${long.access_token}`);
      const granted = (perms.data as { permission: string; status: string }[]).filter((p) => p.status === 'granted').map((p) => p.permission);
      const pages = await getJson(`${GRAPH}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=100&access_token=${long.access_token}`);
      for (const pg of pages.data as { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username: string } }[]) {
        if (platform === 'facebook') {
          await saveAccount(uid, 'facebook', pg.id, pg.name, granted, pg.access_token, null, null);
          names.push(pg.name);
        } else if (pg.instagram_business_account) {
          const ig = pg.instagram_business_account;
          await saveAccount(uid, 'instagram', ig.id, `@${ig.username}`, granted, pg.access_token, null, null);
          names.push(`@${ig.username}`);
        }
      }
      if (!names.length) {
        return back(returnTo, { error: platform === 'instagram'
          ? 'No Instagram Professional account linked to a Facebook Page was found. Switch Instagram to a Business or Creator account and link it to your Page, then try again.'
          : 'No Facebook Pages were shared. Make sure you manage a Page and select it during authorization.' });
      }
    } else if (platform === 'youtube') {
      const t = await getJson('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri(platform), grant_type: 'authorization_code' }) });
      const ch = await getJson('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { authorization: `Bearer ${t.access_token}` } });
      for (const c of (ch.items ?? []) as { id: string; snippet: { title: string } }[]) {
        await saveAccount(uid, 'youtube', c.id, c.snippet.title, String(t.scope ?? '').split(' '), t.access_token, t.refresh_token ?? null, new Date(Date.now() + Number(t.expires_in ?? 3600) * 1000));
        names.push(c.snippet.title);
      }
      if (!names.length) return back(returnTo, { error: 'No YouTube channel was found on that Google account.' });
    } else if (platform === 'tiktok') {
      const t = await getJson('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY!, client_secret: env.TIKTOK_CLIENT_SECRET!, code, grant_type: 'authorization_code', redirect_uri: redirectUri(platform) }) });
      const u = await getJson('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', { headers: { authorization: `Bearer ${t.access_token}` } });
      const name = u.data?.user?.display_name ?? 'TikTok account';
      await saveAccount(uid, 'tiktok', t.open_id, name, String(t.scope ?? '').split(','), t.access_token, t.refresh_token ?? null, new Date(Date.now() + Number(t.expires_in ?? 86400) * 1000));
      names.push(name);
    } else if (platform === 'linkedin') {
      const t = await getJson('https://www.linkedin.com/oauth/v2/accessToken', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: env.LINKEDIN_CLIENT_ID!, client_secret: env.LINKEDIN_CLIENT_SECRET!, redirect_uri: redirectUri(platform) }) });
      const orgs = await getJson('https://api.linkedin.com/rest/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED', {
        headers: { authorization: `Bearer ${t.access_token}`, 'LinkedIn-Version': env.LINKEDIN_VERSION ?? '202511', 'X-Restli-Protocol-Version': '2.0.0' } });
      for (const el of (orgs.elements ?? []) as { organization: string }[]) {
        const orgId = el.organization.split(':').pop()!;
        await saveAccount(uid, 'linkedin', orgId, `LinkedIn Page ${orgId}`, String(t.scope ?? '').split(','), t.access_token, t.refresh_token ?? null, new Date(Date.now() + Number(t.expires_in ?? 5184000) * 1000));
        names.push(`LinkedIn Page ${orgId}`);
      }
      if (!names.length) return back(returnTo, { error: 'No LinkedIn Pages where you are an administrator were found.' });
    } else {
      return back(returnTo, { error: 'Unsupported platform' });
    }
    await activity(uid, 'connection', `Connected ${names.join(', ')}`);
    return back(returnTo, { connected: names.join(', ') });
  } catch (e) {
    console.error('oauth', platform, e);
    return back(returnTo, { error: `Connection failed: ${e instanceof Error ? e.message : 'unknown error'}` });
  }
}
