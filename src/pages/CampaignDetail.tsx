import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Copy, ExternalLink, Pencil, RefreshCw, XCircle, CheckCircle2, Loader2, Share2, Link2, Eye, MessageCircle, Users,
  BellRing, Lightbulb, Globe, Check,
} from 'lucide-react';
import { Card, DemoBadge, Notice, PageHeader, PlatformBadge, Spinner, StatusBadge } from '../components/ui';
import { api, db, logActivity, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import { platformById, AUDIENCES, OBJECTIVES } from '../lib/constants';
import { signedUrls, toLocalInput } from '../lib/campaignStore';
import { captionWithLink, downloadReminder, ensureListing, FREE_REACH, listingUrl, sharePost, SOURCE_LABEL } from '../lib/listing';
import type { Asset, Campaign, LinkEvent, ScheduledPost } from '../lib/types';

export default function CampaignDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; content: string; when: string } | null>(null);
  const { data, loading, reload } = useAsync(async () => {
    const c = must(await db.from('campaigns').select('*, properties(*)').eq('id', id!).single()) as Campaign;
    const posts = must(await db.from('scheduled_posts').select('*').eq('campaign_id', id!).order('created_at')) as ScheduledPost[];
    const assets = must(await db.from('assets').select('*').eq('campaign_id', id!).neq('kind', 'document').order('created_at')) as Asset[];
    const events = must(await db.from('link_events').select('id, campaign_id, kind, src, created_at').eq('campaign_id', id!)) as LinkEvent[];
    let urls: Record<string, string> = {};
    try { urls = assets.length ? await signedUrls(assets.map((a) => a.storage_key)) : {}; } catch { /* sharing falls back to text only */ }
    return { c, posts, assets, events, urls };
  }, [id]);

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(null), 3500); };
  const act = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setErr(null);
    try { await fn(); await reload(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(null); }
  };

  if (loading) return <Spinner />;
  if (!data) return <Notice kind="error">Campaign not found.</Notice>;
  const { c, posts, assets, events, urls } = data;
  const slug = c.listing_published ? c.slug : null;
  const media = assets.filter((a) => urls[a.storage_key] && (a.mime_type?.startsWith('image/') || a.mime_type?.startsWith('video/')))
    .map((a) => ({ url: urls[a.storage_key], name: a.file_name, mime: a.mime_type }));

  const share = (p: ScheduledPost) => act(`share-${p.id}`, async () => {
    const text = captionWithLink(p.content, p.platform, slug);
    const mediaFor = p.platform === 'whatsapp' || p.platform === 'linkedin' || p.platform === 'facebook' ? media.slice(0, 4) : media;
    const out = await sharePost({ text, platform: p.platform, mediaUrls: mediaFor });
    if (out === 'copied') flash('Caption and link copied. Open the app, paste it into your post and attach your photos or video.');
    else if (out === 'shared') flash(`Caption copied too, in case ${platformById(p.platform)?.name} didn't keep it. Paste it if needed, then tap "I've posted it".`);
  });

  const count = (kind: LinkEvent['kind']) => events.filter((e) => e.kind === kind).length;
  const bySrc = Object.entries(events.reduce<Record<string, { visit: number; whatsapp_click: number; call_click: number; enquiry: number }>>((m, e) => {
    m[e.src] ??= { visit: 0, whatsapp_click: 0, call_click: 0, enquiry: 0 };
    m[e.src][e.kind]++;
    return m;
  }, {})).sort((a, b) => b[1].visit + b[1].enquiry * 10 - (a[1].visit + a[1].enquiry * 10));

  const tips = c.audiences.map((a) => ({ a, t: FREE_REACH[a] })).filter((x) => x.t);
  const pending = posts.filter((p) => ['manual_required', 'scheduled', 'draft', 'failed'].includes(p.status));

  return (
    <div>
      <PageHeader
        eyebrow="Campaign"
        title={c.title}
        subtitle={[c.properties?.name, c.properties?.location].filter(Boolean).join(' · ')}
        actions={<Link to={`/publish/${c.id}`} className="btn-ghost"><Pencil className="h-4 w-4" /> Edit</Link>}
      />
      {params.get('approved') && <div className="mb-4"><Notice kind="success">Approved. Your listing page is live. Tap <b>Share</b> on each post below to post it from your phone with the tracked link.</Notice></div>}
      {c.is_demo && <div className="mb-4"><Notice kind="warn"><DemoBadge /> This is a demo campaign. Nothing here was really published.</Notice></div>}
      {err && <div className="mb-4"><Notice kind="error">{err}</Notice></div>}
      {toast && <div className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl bg-navy-900 px-4 py-3 text-sm text-white shadow-lift lg:bottom-8">{toast}</div>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <ListingCard c={c} slug={slug} busy={busy === 'listing'} onPublish={() => act('listing', async () => { await ensureListing(c.id, c.title); flash('Listing page is live.'); })}
            onToggleOff={() => act('listing', async () => { must(await db.from('campaigns').update({ listing_published: false }).eq('id', c.id)); })} flash={flash} />

          <Card title={<span className="flex items-center gap-2"><Share2 className="h-5 w-5 text-navy-600" /> Posts to share</span>}>
            {!posts.length ? <p className="text-sm text-slate-500">No posts yet. Approve the campaign in Upload & Publish.</p> : (
              <ul className="space-y-4">
                {posts.map((p) => {
                  const due = p.status === 'manual_required';
                  return (
                    <li key={p.id} className={`rounded-2xl border p-4 ${due ? 'border-gold-300 bg-gold-50/40' : 'border-slate-200'}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <PlatformBadge id={p.platform} size="md" />
                        <div className="min-w-0">
                          <b className="block text-sm text-navy-900">{platformById(p.platform)?.name}</b>
                          <span className="text-xs text-slate-500">
                            {p.published_at ? `Posted ${format(new Date(p.published_at), 'd MMM, HH:mm')}` : p.scheduled_at && p.status === 'scheduled' ? `Reminder ${format(new Date(p.scheduled_at), 'd MMM, HH:mm')}` : due ? 'Ready to share' : ''}
                          </span>
                        </div>
                        <span className="ml-auto">{due ? <span className="rounded-full bg-gold-200 px-2 py-0.5 text-xs font-bold text-gold-700">Ready to share</span> : <StatusBadge status={p.status} />}</span>
                      </div>
                      {editing?.id === p.id ? (
                        <div className="mt-3 space-y-2">
                          <textarea className="input min-h-[120px]" value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} />
                          <label className="label">Remind me at</label>
                          <input type="datetime-local" className="input w-auto" value={editing.when} onChange={(e) => setEditing({ ...editing, when: e.target.value })} />
                          <div className="flex gap-2">
                            <button className="btn-navy" onClick={() => act(p.id, async () => {
                              if (!editing.when || new Date(editing.when) <= new Date()) throw new Error('Pick a future time.');
                              must(await db.from('scheduled_posts').update({ content: editing.content, scheduled_at: new Date(editing.when).toISOString(), status: 'scheduled', last_error: null }).eq('id', p.id));
                              setEditing(null);
                            })}>Save</button>
                            <button className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 line-clamp-6 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-xl bg-white p-3 text-sm ring-1 ring-slate-100">{captionWithLink(p.content, p.platform, slug)}</p>
                      )}
                      {p.last_error && p.status === 'failed' && <p className="mt-2 text-xs text-red-600">{p.last_error}</p>}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {p.status !== 'published' && p.status !== 'cancelled' && (
                          <>
                            <button className="btn-gold h-10" disabled={!!busy} onClick={() => share(p)}>
                              {busy === `share-${p.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />} Share
                            </button>
                            <button className="btn-ghost h-10" onClick={() => { navigator.clipboard.writeText(captionWithLink(p.content, p.platform, slug)); flash('Caption and link copied.'); }}><Copy className="h-4 w-4" /> Copy</button>
                            <button className="btn-navy h-10" disabled={!!busy} onClick={() => act(p.id, async () => {
                              await api('/posts/mark-manual', { id: p.id, url: null });
                              await logActivity('publish', `Posted “${c.title}” on ${platformById(p.platform)?.name}`, c.id);
                            })}><CheckCircle2 className="h-4 w-4" /> I've posted it</button>
                          </>
                        )}
                        {p.external_url && <a href={p.external_url} target="_blank" rel="noreferrer" className="btn-ghost h-10"><ExternalLink className="h-4 w-4" /> View post</a>}
                        {p.status === 'scheduled' && p.scheduled_at && (
                          <button className="btn-ghost h-10" onClick={() => downloadReminder(`Post “${c.title}” on ${platformById(p.platform)?.name}`, new Date(p.scheduled_at!), window.location.href)}>
                            <BellRing className="h-4 w-4" /> Add to my calendar
                          </button>
                        )}
                        {['scheduled', 'draft', 'failed', 'manual_required'].includes(p.status) && !editing && (
                          <button className="btn-ghost h-10 w-10 px-0" title="Edit or set a reminder" onClick={() => setEditing({ id: p.id, content: p.content, when: p.scheduled_at ? toLocalInput(new Date(p.scheduled_at)) : toLocalInput(new Date(Date.now() + 3600e3)) })}><Pencil className="h-4 w-4" /></button>
                        )}
                        {p.status === 'failed' && !c.is_demo && (
                          <button className="btn-ghost h-10" disabled={!!busy} onClick={() => act(p.id, async () => { await api('/posts/publish', { ids: [p.id] }); })}><RefreshCw className="h-4 w-4" /> Retry auto-post</button>
                        )}
                        {['scheduled', 'draft', 'manual_required', 'failed'].includes(p.status) && (
                          <button className="btn-ghost h-10 w-10 px-0 text-red-600" title="Cancel this post" disabled={!!busy} onClick={() => act(p.id, async () => {
                            must(await db.from('scheduled_posts').update({ status: 'cancelled' }).eq('id', p.id));
                            await logActivity('cancel', `Cancelled ${platformById(p.platform)?.name} post for “${c.title}”`, c.id);
                          })}><XCircle className="h-4 w-4" /></button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {pending.length > 0 && (
              <p className="mt-4 text-xs leading-relaxed text-slate-500">
                <b>How Share works:</b> on your phone, Share opens the normal share menu with your photos or video attached, and copies the caption with your tracked link. Pick Facebook, Instagram, WhatsApp or TikTok, paste the caption if the app asks, post it, then come back and tap <b>I've posted it</b>.
              </p>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card title="Results from your link">
            {!slug ? <p className="text-sm text-slate-500">Publish your listing page to start tracking visits and enquiries.</p> : (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[{ k: 'visit' as const, l: 'Visits', i: Eye }, { k: 'whatsapp_click' as const, l: 'WhatsApp taps', i: MessageCircle }, { k: 'enquiry' as const, l: 'Enquiries', i: Users }].map((x) => (
                    <div key={x.k} className="rounded-xl bg-navy-50 p-3">
                      <x.i className="mx-auto h-4 w-4 text-navy-600" />
                      <p className="mt-1 text-2xl font-extrabold text-navy-900">{count(x.k)}</p>
                      <p className="text-[11px] font-medium text-slate-500">{x.l}</p>
                    </div>
                  ))}
                </div>
                {bySrc.length ? (
                  <table className="mt-4 w-full text-sm">
                    <thead><tr className="text-left text-xs text-slate-500"><th className="pb-2 font-medium">From</th><th className="pb-2 text-right font-medium">Visits</th><th className="pb-2 text-right font-medium">WA</th><th className="pb-2 text-right font-medium">Enq.</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {bySrc.map(([s, v]) => (
                        <tr key={s}><td className="py-2"><span className="flex items-center gap-2">{platformById(s) ? <PlatformBadge id={s} /> : <Globe className="h-4 w-4 text-slate-400" />}{SOURCE_LABEL(s)}</span></td>
                          <td className="py-2 text-right font-semibold">{v.visit}</td><td className="py-2 text-right">{v.whatsapp_click}</td><td className="py-2 text-right font-semibold text-emerald-700">{v.enquiry}</td></tr>
                      ))}
                    </tbody>
                  </table>
                ) : <p className="mt-4 text-sm text-slate-500">No visits yet. Numbers appear here as soon as someone opens your link.</p>}
                <p className="mt-3 text-[11px] text-slate-400">Counted by your listing page itself, so these are real visits. Views inside each app (likes, reach) aren't visible without connecting that account.</p>
              </>
            )}
          </Card>

          {tips.length > 0 && (
            <Card title={<span className="flex items-center gap-2"><Lightbulb className="h-5 w-5 text-gold-500" /> Free ways to reach more buyers</span>}>
              <div className="space-y-4">
                {tips.map(({ a, t }) => (
                  <div key={a}>
                    <p className="text-sm font-bold text-navy-900">{AUDIENCES.find((x) => x.id === a)?.name}</p>
                    <ul className="mt-1.5 space-y-1.5">{t.tips.map((x) => <li key={x} className="flex gap-2 text-sm text-slate-600"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{x}</li>)}</ul>
                    <button className="mt-2 flex flex-wrap gap-1.5" title="Copy hashtags" onClick={() => { navigator.clipboard.writeText(t.tags.join(' ')); flash('Hashtags copied.'); }}>
                      {t.tags.map((h) => <span key={h} className="rounded-full bg-navy-50 px-2 py-0.5 text-xs font-medium text-navy-700">{h}</span>)}
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card title="Campaign details">
            <dl className="space-y-3 text-sm">
              <div><dt className="label">Status</dt><dd><StatusBadge status={c.status} /></dd></div>
              <div><dt className="label">Objective</dt><dd>{OBJECTIVES.find((o) => o.id === c.objective)?.name ?? '—'}</dd></div>
              <div><dt className="label">Audiences</dt><dd>{c.audiences.map((a) => AUDIENCES.find((x) => x.id === a)?.name).join(', ') || '—'}</dd></div>
              <div><dt className="label">Locations</dt><dd>{c.target_locations.join(', ') || '—'}</dd></div>
              <div><dt className="label">Created</dt><dd>{format(new Date(c.created_at), 'd MMM yyyy')}</dd></div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ListingCard({ c, slug, busy, onPublish, onToggleOff, flash }: { c: Campaign; slug: string | null; busy: boolean; onPublish: () => void; onToggleOff: () => void; flash: (t: string) => void }) {
  if (c.is_demo) return null;
  if (!slug) return (
    <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-navy-50 text-navy-600"><Link2 className="h-6 w-6" /></span>
        <div className="flex-1">
          <p className="font-bold text-navy-900">Create a listing page</p>
          <p className="text-sm text-slate-500">A free page with your photos, video, price, enquiry form and WhatsApp button. Every post links to it, so you can see which platform brings buyers.</p>
        </div>
        <button className="btn-gold" disabled={busy} onClick={onPublish}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} Create page</button>
      </div>
    </Card>
  );
  const url = listingUrl(slug);
  return (
    <Card title={<span className="flex items-center gap-2"><Link2 className="h-5 w-5 text-navy-600" /> Your listing page</span>} action={<span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">Live</span>}>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 pl-3">
        <code className="min-w-0 flex-1 truncate text-xs text-navy-800">{url}</code>
        <button className="btn-ghost h-9 px-3" onClick={() => { navigator.clipboard.writeText(url); flash('Link copied.'); }}><Copy className="h-4 w-4" /> Copy</button>
        <a className="btn-ghost h-9 w-9 px-0" href={url} target="_blank" rel="noreferrer" title="Open"><ExternalLink className="h-4 w-4" /></a>
      </div>
      <p className="mt-3 text-xs font-semibold text-slate-500">Copy a link tagged for each platform</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {['facebook', 'instagram', 'whatsapp', 'tiktok', 'youtube', 'linkedin'].map((s) => (
          <button key={s} title={`Copy ${platformById(s)?.name} link`} onClick={() => { navigator.clipboard.writeText(listingUrl(slug, s)); flash(`${platformById(s)?.name} link copied.`); }} className="rounded-xl transition hover:scale-105"><PlatformBadge id={s} size="md" /></button>
        ))}
      </div>
      <button className="mt-4 text-xs font-semibold text-slate-400 hover:text-red-600" disabled={busy} onClick={onToggleOff}>Take the page offline</button>
    </Card>
  );
}
