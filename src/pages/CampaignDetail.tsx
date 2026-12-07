import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Copy, ExternalLink, Pencil, RefreshCw, XCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Card, DemoBadge, Notice, PageHeader, PlatformBadge, Spinner, StatusBadge } from '../components/ui';
import { api, db, logActivity, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import { platformById, AUDIENCES, OBJECTIVES } from '../lib/constants';
import { toLocalInput } from '../lib/campaignStore';
import type { Campaign, ScheduledPost } from '../lib/types';

export default function CampaignDetail() {
  const { id } = useParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; content: string; when: string } | null>(null);
  const { data, loading, reload } = useAsync(async () => {
    const c = must(await db.from('campaigns').select('*, properties(*)').eq('id', id!).single()) as Campaign;
    const posts = must(await db.from('scheduled_posts').select('*').eq('campaign_id', id!).order('created_at')) as ScheduledPost[];
    return { c, posts };
  }, [id]);

  const act = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setErr(null);
    try { await fn(); await reload(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(null); }
  };

  if (loading) return <Spinner />;
  if (!data) return <Notice kind="error">Campaign not found.</Notice>;
  const { c, posts } = data;

  return (
    <div>
      <PageHeader
        title={c.title}
        subtitle={[c.properties?.name, c.properties?.location].filter(Boolean).join(' · ')}
        actions={<><Link to={`/publish/${c.id}`} className="btn-ghost"><Pencil className="h-4 w-4" /> Edit in Upload & Publish</Link></>}
      />
      {c.is_demo && <div className="mb-4"><Notice kind="warn"><DemoBadge /> This is a demo campaign. Nothing here was really published.</Notice></div>}
      {err && <div className="mb-4"><Notice kind="error">{err}</Notice></div>}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Posts & publishing status" className="xl:col-span-2">
          {!posts.length ? <p className="text-sm text-slate-500">No posts yet. Approve the campaign in Upload & Publish.</p> : (
            <ul className="space-y-4">
              {posts.map((p) => (
                <li key={p.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <PlatformBadge id={p.platform} /><b className="text-sm">{platformById(p.platform)?.name}</b><StatusBadge status={p.status} />
                    <span className="ml-auto text-xs text-slate-500">
                      {p.published_at ? `Published ${format(new Date(p.published_at), 'd MMM yyyy, HH:mm')}` : p.scheduled_at ? `Scheduled ${format(new Date(p.scheduled_at), 'd MMM yyyy, HH:mm')}` : 'Not scheduled'}
                    </span>
                  </div>
                  {editing?.id === p.id ? (
                    <div className="mt-3 space-y-2">
                      <textarea className="input min-h-[120px]" value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} />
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
                    <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{p.content}</p>
                  )}
                  {p.last_error && <p className={`mt-2 text-xs ${p.status === 'failed' ? 'text-red-600' : 'text-amber-700'}`}>{p.last_error}{p.attempts > 0 ? ` (attempt ${p.attempts})` : ''}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.external_url && <a href={p.external_url} target="_blank" rel="noreferrer" className="btn-ghost h-9 px-3"><ExternalLink className="h-4 w-4" /> View post</a>}
                    {['scheduled', 'draft', 'failed'].includes(p.status) && !editing && (
                      <button className="btn-ghost h-9 px-3" onClick={() => setEditing({ id: p.id, content: p.content, when: p.scheduled_at ? toLocalInput(new Date(p.scheduled_at)) : toLocalInput(new Date(Date.now() + 3600e3)) })}><Pencil className="h-4 w-4" /> Edit</button>
                    )}
                    {['scheduled', 'failed'].includes(p.status) && !c.is_demo && (
                      <button className="btn-ghost h-9 px-3" disabled={!!busy} onClick={() => act(p.id, async () => { await api('/posts/publish', { ids: [p.id] }); })}>
                        {busy === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} {p.status === 'failed' ? 'Retry now' : 'Publish now'}
                      </button>
                    )}
                    {p.status === 'manual_required' && (
                      <>
                        <button className="btn-ghost h-9 px-3" onClick={() => navigator.clipboard.writeText(p.content)}><Copy className="h-4 w-4" /> Copy caption</button>
                        <button className="btn-navy h-9 px-3" disabled={!!busy} onClick={() => act(p.id, async () => {
                          const url = window.prompt('Paste the link to the post you published (optional):') ?? '';
                          await api('/posts/mark-manual', { id: p.id, url: url.trim() || null });
                          await logActivity('publish', `Marked ${platformById(p.platform)?.name} post for “${c.title}” as published manually`, c.id);
                        })}><CheckCircle2 className="h-4 w-4" /> I've posted it</button>
                      </>
                    )}
                    {['scheduled', 'draft', 'manual_required', 'failed'].includes(p.status) && (
                      <button className="btn-danger h-9 px-3" disabled={!!busy} onClick={() => act(p.id, async () => {
                        must(await db.from('scheduled_posts').update({ status: 'cancelled' }).eq('id', p.id));
                        await logActivity('cancel', `Cancelled ${platformById(p.platform)?.name} post for “${c.title}”`, c.id);
                      })}><XCircle className="h-4 w-4" /> Cancel</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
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
  );
}
