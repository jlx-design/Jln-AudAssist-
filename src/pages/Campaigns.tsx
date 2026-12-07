import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { DemoBadge, Empty, PageHeader, PlatformBadge, Spinner, StatusBadge } from '../components/ui';
import { db, logActivity, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import type { Campaign } from '../lib/types';

export default function Campaigns() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data, loading, reload } = useAsync(async () => must(await db.from('campaigns').select('*, properties(name, location)').order('updated_at', { ascending: false })) as Campaign[]);

  const duplicate = async (c: Campaign) => {
    const copy = must(await db.from('campaigns').insert({
      title: `${c.title} (copy)`, objective: c.objective, platforms: c.platforms, audiences: c.audiences,
      target_locations: c.target_locations, property_id: c.property_id, status: 'draft',
    }).select('id').single()) as { id: string };
    const caps = must(await db.from('captions').select('platform, style, content, hashtags, source').eq('campaign_id', c.id)) as object[];
    if (caps.length) must(await db.from('captions').insert(caps.map((x) => ({ ...x, campaign_id: copy.id, approved: false }))));
    const assets = must(await db.from('assets').select('storage_key, file_name, mime_type, size_bytes, kind').eq('campaign_id', c.id)) as object[];
    if (assets.length) must(await db.from('assets').insert(assets.map((x) => ({ ...x, campaign_id: copy.id }))));
    await logActivity('campaign', `Duplicated “${c.title}”`, copy.id);
    nav(`/publish/${copy.id}`);
  };
  const remove = async (c: Campaign) => {
    if (!window.confirm(`Delete “${c.title}”? Scheduled posts for it are cancelled. Published posts stay on the platforms.`)) return;
    must(await db.from('campaigns').delete().eq('id', c.id));
    reload();
  };

  const rows = (data ?? []).filter((c) => (!status || c.status === status) && (!q || c.title.toLowerCase().includes(q.toLowerCase())));

  return (
    <div>
      <PageHeader title="Campaign Management" subtitle="Drafts, scheduled and published campaigns." actions={<Link to="/publish" className="btn-gold"><Plus className="h-4 w-4" /> New campaign</Link>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search campaigns" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>{['draft', 'scheduled', 'publishing', 'published', 'partially_failed', 'failed', 'cancelled'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
      </div>
      {loading ? <Spinner /> : !rows.length ? (
        <Empty title="No campaigns yet" action={<Link to="/publish" className="btn-gold">Create your first campaign</Link>}>Upload materials and generate captions to start.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Campaign</th><th className="px-4 py-3">Platforms</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/campaigns/${c.id}`} className="font-semibold text-navy-900 hover:underline">{c.title}</Link> {c.is_demo && <DemoBadge />}
                    <p className="text-xs text-slate-500">{c.properties?.name}{c.properties?.location ? ` · ${c.properties.location}` : ''}</p>
                  </td>
                  <td className="px-4 py-3"><div className="flex gap-1">{c.platforms.map((p) => <PlatformBadge key={p} id={p} />)}</div></td>
                  <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                  <td className="px-4 py-3 text-xs text-slate-500">{format(new Date(c.updated_at), 'd MMM yyyy')}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Link to={`/publish/${c.id}`} className="btn-ghost h-9 w-9 px-0" title="Edit"><Pencil className="h-4 w-4" /></Link>
                      <button className="btn-ghost h-9 w-9 px-0" title="Duplicate" onClick={() => duplicate(c)}><Copy className="h-4 w-4" /></button>
                      <button className="btn-danger h-9 w-9 px-0" title="Delete" onClick={() => remove(c)}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
