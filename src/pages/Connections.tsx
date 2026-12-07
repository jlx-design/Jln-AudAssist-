import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Copy, ExternalLink, CheckCircle2, AlertTriangle, Link2, Unplug, Loader2, ShieldCheck, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { Notice, PageHeader, PlatformBadge, Spinner } from '../components/ui';
import { PLATFORMS } from '../lib/constants';
import { API_URL, api, db, logActivity, must } from '../lib/neon';
import { useSocialAccounts } from '../lib/hooks';

const SETUP: Record<string, { portal: string; label: string; app: string; notes: string }> = {
  facebook: { portal: 'https://developers.facebook.com/apps', label: 'Meta for Developers', app: 'Create an app (type Business), add Facebook Login for Business.', notes: 'Env vars: META_APP_ID, META_APP_SECRET. While the app is in Development mode, you (the app admin) can connect your own Pages and publish without App Review.' },
  instagram: { portal: 'https://developers.facebook.com/apps', label: 'Meta for Developers', app: 'Use the same Meta app as Facebook. Your Instagram must be a Professional account linked to a Facebook Page.', notes: 'Env vars: META_APP_ID, META_APP_SECRET (shared with Facebook). Photos (JPEG) publish in Phase 1.' },
  tiktok: { portal: 'https://developers.tiktok.com/apps', label: 'TikTok for Developers', app: 'Create an app and add Login Kit and Content Posting API.', notes: 'Env vars: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET. TikTok publishing is manual in Phase 1.' },
  youtube: { portal: 'https://console.cloud.google.com/apis/credentials', label: 'Google Cloud Console', app: 'Enable YouTube Data API v3 and create an OAuth client (Web application).', notes: 'Env vars: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET. YouTube publishing is manual in Phase 1.' },
  linkedin: { portal: 'https://www.linkedin.com/developers/apps', label: 'LinkedIn Developers', app: 'Create an app and request Sign In and Share on LinkedIn.', notes: 'Env vars: LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET. LinkedIn publishing is manual in Phase 1.' },
};

function SetupGuide({ id, name }: { id: string; name: string }) {
  const g = SETUP[id];
  const [copied, setCopied] = useState(false);
  if (!g) return null;
  const redirect = `${API_URL}/oauth/callback/${id}`;
  return (
    <div className="mt-3 rounded-xl border border-gold-200 bg-gold-50/60 p-4 text-xs text-slate-700">
      <p className="font-semibold text-navy-900">How to enable {name} (one-time setup)</p>
      <ol className="mt-2 list-decimal space-y-2 pl-5">
        <li>Open <a className="inline-flex items-center gap-1 font-semibold text-navy-700 underline" href={g.portal} target="_blank" rel="noreferrer">{g.label} <ExternalLink className="h-3 w-3" /></a>. {g.app}</li>
        <li>Add this redirect URI to the app:
          <div className="mt-1 flex items-center gap-2 rounded-lg border bg-white p-2">
            <code className="min-w-0 flex-1 break-all text-[11px]">{redirect}</code>
            <button className="btn-ghost h-9 px-3" onClick={() => { navigator.clipboard.writeText(redirect); setCopied(true); setTimeout(() => setCopied(false), 1500); }}><Copy className="h-3.5 w-3.5" /> {copied ? 'Copied' : 'Copy'}</button>
          </div>
        </li>
        <li>{g.notes}</li>
        <li>Send the app ID and secret to whoever manages the server (they go in the function's environment, never in the browser). Then Connect will light up.</li>
      </ol>
    </div>
  );
}

interface IntegrationStatus { platform: string; configured: boolean; missing: string[] }

export default function Connections() {
  const accounts = useSocialAccounts();
  const [status, setStatus] = useState<Record<string, IntegrationStatus>>({});
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success' | 'info'; text: string } | null>(null);

  useEffect(() => {
    api<{ integrations: IntegrationStatus[] }>('/integrations/status')
      .then((r) => setStatus(Object.fromEntries(r.integrations.map((i) => [i.platform, i]))))
      .catch((e) => setStatusErr(e.message));
    const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    if (q.get('connected')) setMsg({ kind: 'success', text: `Connected ${q.get('connected')}.` });
    if (q.get('error')) setMsg({ kind: 'error', text: q.get('error')! });
  }, []);

  const connect = async (platform: string) => {
    setBusy(platform); setMsg(null);
    try {
      const returnTo = window.location.href.split('#')[0] + '#/connections';
      const r = await api<{ url: string }>('/oauth/start', { platform, returnTo });
      window.location.href = r.url; // official platform authorization page
    } catch (e) {
      setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'Could not start authorization' });
      setOpen(platform);
      setBusy(null);
    }
  };

  const disconnect = async (id: string, name: string) => {
    if (!window.confirm(`Disconnect ${name}? Scheduled posts for this account will need a new connection or manual publishing.`)) return;
    setBusy(id);
    try {
      must(await db.from('social_accounts').delete().eq('id', id));
      await logActivity('connection', `Disconnected ${name}`);
      accounts.reload();
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'Disconnect failed' }); } finally { setBusy(null); }
  };

  return (
    <div>
      <PageHeader title="Social Connections" eyebrow="Optional" subtitle="Connect accounts through each platform's official authorization. JLn AudAssist never asks for your social media passwords." />
      <div className="mb-4"><Notice kind="success"><b>Optional.</b> You don't need to connect anything to use JLn AudAssist. Every campaign gets a listing page and a one-tap Share button that posts from your phone, with visits and enquiries tracked for you. Connecting an account only adds automatic posting, which needs a developer app from each platform.</Notice></div>
      <div className="mb-6"><Notice kind="info"><span className="inline-flex items-center gap-1 font-semibold"><ShieldCheck className="h-4 w-4" /> How connections work</span> You sign in on the platform's own page and grant specific permissions. Access tokens are stored on the server only and never reach your browser. You can disconnect at any time.</Notice></div>
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      {statusErr && <div className="mb-4"><Notice kind="warn">Couldn't check which platform apps are configured: {statusErr}</Notice></div>}
      {accounts.loading ? <Spinner /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {PLATFORMS.map((p) => {
            const list = (accounts.data ?? []).filter((a) => a.platform === p.id);
            const st = status[p.id];
            const isOpen = open === p.id;
            return (
              <div key={p.id} className="card p-5">
                <div className="flex items-start gap-3">
                  <PlatformBadge id={p.id} size="md" />
                  <div className="flex-1">
                    <p className="font-semibold text-navy-900">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.accountType}</p>
                  </div>
                  {list.some((a) => a.status === 'connected')
                    ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Connected</span>
                    : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Not connected</span>}
                </div>

                {list.map((a) => (
                  <div key={a.id} className="mt-4 rounded-xl border border-slate-200 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <b>{a.account_name ?? 'Account'}</b>
                      <span className={`text-xs font-semibold capitalize ${a.status === 'connected' ? 'text-emerald-700' : 'text-amber-700'}`}>{a.status}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">Permissions: {a.scopes.length ? a.scopes.join(', ') : '—'}</p>
                    {a.connected_at && <p className="text-xs text-slate-500">Connected {format(new Date(a.connected_at), 'd MMM yyyy')}{a.expires_at ? ` · access expires ${format(new Date(a.expires_at), 'd MMM yyyy')}` : ''}</p>}
                    {a.last_error && <p className="mt-1 flex items-center gap-1 text-xs text-amber-700"><AlertTriangle className="h-3.5 w-3.5" /> {a.last_error}</p>}
                    <div className="mt-2 flex gap-2">
                      {a.status !== 'connected' && <button className="btn-ghost h-9 px-3" onClick={() => connect(p.id)}><RefreshCw className="h-4 w-4" /> Reconnect</button>}
                      <button className="btn-danger h-9 px-3" disabled={busy === a.id} onClick={() => disconnect(a.id, a.account_name ?? p.name)}><Unplug className="h-4 w-4" /> Disconnect</button>
                    </div>
                  </div>
                ))}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button className="btn-navy" disabled={busy === p.id || st?.configured === false} onClick={() => connect(p.id)}>
                    {busy === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} {list.length ? 'Add another' : 'Connect'}
                  </button>
                  <button className="btn-ghost" onClick={() => setOpen(isOpen ? null : p.id)}>Requirements {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</button>
                </div>
                {st?.configured === false && (
                  <p className="mt-2 text-xs text-amber-700">Not available yet: the {p.name} developer app isn't configured on the server{st.missing.length ? ` (missing ${st.missing.join(', ')})` : ''}. Until then, posts for {p.name} are prepared for manual publishing.</p>
                )}
                {st?.configured === false && <SetupGuide id={p.id} name={p.name} />}
                {isOpen && (
                  <ul className="mt-3 list-disc space-y-1 rounded-xl bg-slate-50 p-4 pl-8 text-xs text-slate-600">
                    {p.requirements.map((r) => <li key={r}>{r}</li>)}
                    <li>Supported formats: {p.formats.join(', ')}</li>
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
