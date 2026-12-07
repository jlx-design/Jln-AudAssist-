import { useState } from 'react';
import { format } from 'date-fns';
import { Download, Plus, Search, X, MessageCircle, Code2, Copy, Loader2 } from 'lucide-react';
import { DemoBadge, Empty, Notice, PageHeader, Spinner } from '../components/ui';
import { API_URL, db, logActivity, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import { LEAD_STATUSES, platformById } from '../lib/constants';
import type { Lead, Property } from '../lib/types';

const SOURCES = ['manual', 'whatsapp', 'website', 'facebook', 'instagram', 'tiktok', 'youtube', 'linkedin', 'phone', 'referral', 'walk_in'];
const srcName = (s: string) => platformById(s)?.name ?? s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export default function Leads() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<'list' | 'capture'>('list');
  const leads = useAsync(async () => must(await db.from('leads').select('*, properties(name)').order('received_at', { ascending: false })) as Lead[]);
  const props = useAsync(async () => must(await db.from('properties').select('*').order('name')) as Property[]);

  const update = async (id: string, patch: Partial<Lead>) => {
    leads.setData((d) => d?.map((l) => (l.id === id ? { ...l, ...patch } : l)) ?? null);
    must(await db.from('leads').update(patch).eq('id', id));
  };

  const rows = (leads.data ?? []).filter((l) => (!status || l.status === status) &&
    (!q || [l.name, l.email, l.phone, l.message, l.properties?.name].some((x) => x?.toLowerCase().includes(q.toLowerCase()))));

  const exportCsv = () => {
    const head = ['Name', 'Email', 'Phone', 'Property', 'Message', 'Source', 'Status', 'Notes', 'Consent', 'Received', 'Demo'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [head.join(','), ...rows.map((l) => [l.name, l.email, l.phone, l.properties?.name, l.message, l.source, l.status, l.notes, l.consent ? 'yes' : 'no', l.received_at, l.is_demo ? 'yes' : ''].map(esc).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `jln-audassist-leads-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div>
      <PageHeader
        title="Leads & Enquiries"
        subtitle="Every enquiry from your campaigns, forms and WhatsApp in one place."
        actions={<>
          <button className="btn-ghost" onClick={exportCsv} disabled={!rows.length}><Download className="h-4 w-4" /> Export CSV</button>
          <button className="btn-gold" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add lead</button>
        </>}
      />
      <div className="mb-4 flex gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold sm:w-fit">
        <button onClick={() => setTab('list')} className={`rounded-lg px-4 py-1.5 ${tab === 'list' ? 'bg-white shadow' : 'text-slate-500'}`}>Leads</button>
        <button onClick={() => setTab('capture')} className={`rounded-lg px-4 py-1.5 ${tab === 'capture' ? 'bg-white shadow' : 'text-slate-500'}`}>Lead capture</button>
      </div>

      {tab === 'capture' ? <LeadCapture properties={props.data ?? []} /> : (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search leads" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All stages</option>{LEAD_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          {leads.loading ? <Spinner /> : !rows.length ? (
            <Empty title="No leads yet">Set up a website form or WhatsApp link under Lead capture, or add enquiries you receive by phone.</Empty>
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="border-b bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-4 py-3">Prospect</th><th className="px-4 py-3">Property & message</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Received</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Follow-up notes</th></tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((l) => (
                    <tr key={l.id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-navy-900">{l.name} {l.is_demo && <DemoBadge />}</p>
                        {l.email && <a className="block text-xs text-sky-700" href={`mailto:${l.email}`}>{l.email}</a>}
                        {l.phone && <a className="block text-xs text-sky-700" href={`https://wa.me/${l.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">{l.phone}</a>}
                        {!l.consent && <p className="mt-1 text-[10px] font-semibold uppercase text-amber-700">No marketing consent</p>}
                      </td>
                      <td className="max-w-xs px-4 py-3"><p className="font-medium">{l.properties?.name ?? '—'}</p><p className="text-xs text-slate-500">{l.message}</p></td>
                      <td className="px-4 py-3 text-xs">{srcName(l.source)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{format(new Date(l.received_at), 'd MMM yyyy, HH:mm')}</td>
                      <td className="px-4 py-3">
                        <select className={`rounded-full border-0 px-2 py-1 text-xs font-semibold ${LEAD_STATUSES.find((s) => s.id === l.status)?.cls}`} value={l.status} onChange={(e) => update(l.id, { status: e.target.value })}>
                          {LEAD_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3"><textarea className="input min-h-[60px] text-xs" defaultValue={l.notes ?? ''} onBlur={(e) => e.target.value !== (l.notes ?? '') && update(l.id, { notes: e.target.value })} placeholder="Add a note…" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 text-xs text-slate-500">Store only what prospects gave you, use it only to respond to their enquiry or as they consented, and delete it on request, in line with Ghana's Data Protection Act, 2012 (Act 843).</p>
        </>
      )}
      {adding && <AddLead properties={props.data ?? []} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); leads.reload(); }} />}
    </div>
  );
}

function AddLead({ properties, onClose, onSaved }: { properties: Property[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', property_id: '', message: '', source: 'manual', consent: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    if (!f.name.trim()) return setErr('Name is required.');
    setBusy(true);
    try {
      must(await db.from('leads').insert({ ...f, property_id: f.property_id || null, email: f.email || null, phone: f.phone || null }));
      await logActivity('lead', `New lead added: ${f.name}`);
      onSaved();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Save failed'); setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4">
      <div className="card w-full max-w-lg p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-xl font-bold">Add lead</h2><button onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Name *</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="label">Email</label><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div><label className="label">Phone / WhatsApp</label><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
          <div><label className="label">Property</label><select className="input" value={f.property_id} onChange={(e) => setF({ ...f, property_id: e.target.value })}><option value="">—</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div><label className="label">Source</label><select className="input" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>{SOURCES.map((s) => <option key={s} value={s}>{srcName(s)}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label">Enquiry message</label><textarea className="input" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
          <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /> The prospect agreed to receive follow-up marketing.</label>
        </div>
        {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
        <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-gold" disabled={busy} onClick={save}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save lead</button></div>
      </div>
    </div>
  );
}

function LeadCapture({ properties }: { properties: Property[] }) {
  const [phone, setPhone] = useState('');
  const [propId, setPropId] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const forms = useAsync(async () => must(await db.from('lead_forms').select('*').order('created_at')) as { id: string; name: string; form_key: string; property_id: string | null }[]);
  const prop = properties.find((p) => p.id === propId);
  const waText = `Hello, I'm interested in ${prop ? prop.name : 'your property'}${prop?.location ? ` in ${prop.location}` : ''}. Please send me more details.`;
  const waLink = phone.replace(/\D/g, '') ? `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(waText)}` : '';
  const copy = (k: string, v: string) => { navigator.clipboard.writeText(v); setCopied(k); setTimeout(() => setCopied(null), 1500); };

  const form = forms.data?.[0];
  const snippet = form ? `<form id="jln-enquiry" style="display:grid;gap:8px;max-width:420px">
  <input name="name" placeholder="Full name" required>
  <input name="email" type="email" placeholder="Email">
  <input name="phone" placeholder="Phone / WhatsApp">
  <textarea name="message" placeholder="Your enquiry"></textarea>
  <label><input type="checkbox" name="consent" value="yes" required> I agree to be contacted about this property.</label>
  <button type="submit">Send enquiry</button>
</form>
<script>
document.getElementById('jln-enquiry').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  const r = await fetch('${API_URL}/leads/webhook?key=${form.form_key}', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, page: location.href })
  });
  e.target.innerHTML = r.ok ? '<p>Thank you! We will be in touch shortly.</p>' : '<p>Sorry, please try again.</p>';
});
</script>` : '';

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="card p-5">
        <h2 className="mb-1 flex items-center gap-2 font-semibold"><MessageCircle className="h-5 w-5 text-[#25D366]" /> WhatsApp click-to-chat link</h2>
        <p className="mb-4 text-sm text-slate-500">Add this link to captions, bios and flyers. Prospects start the chat themselves, so you only message people who reached out.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Your WhatsApp number</label><input className="input" placeholder="+233 24 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <div><label className="label">Property</label><select className="input" value={propId} onChange={(e) => setPropId(e.target.value)}><option value="">Any property</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        </div>
        {waLink && (
          <div className="mt-4 rounded-xl bg-slate-50 p-3">
            <p className="break-all text-xs text-sky-700">{waLink}</p>
            <button className="btn-ghost mt-2 h-9 px-3" onClick={() => copy('wa', waLink)}><Copy className="h-4 w-4" /> {copied === 'wa' ? 'Copied' : 'Copy link'}</button>
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">Conversations stay in WhatsApp. Add each serious enquiry here with "Add lead". Automatic import from WhatsApp Business needs the WhatsApp Cloud API connection.</p>
      </div>
      <div className="card p-5">
        <h2 className="mb-1 flex items-center gap-2 font-semibold"><Code2 className="h-5 w-5 text-navy-600" /> Website enquiry form</h2>
        <p className="mb-4 text-sm text-slate-500">Paste this form on your website. Submissions appear here as leads, with the prospect's consent recorded.</p>
        {forms.loading ? <Spinner /> : !form ? (
          <button className="btn-navy" onClick={async () => { must(await db.from('lead_forms').insert({ name: 'Website enquiry form' })); forms.reload(); }}>Create my form key</button>
        ) : !API_URL ? <Notice kind="warn">The server function URL isn't configured yet, so the form can't receive submissions.</Notice> : (
          <>
            <pre className="max-h-72 overflow-auto rounded-xl bg-navy-950 p-3 text-[11px] leading-relaxed text-gold-100">{snippet}</pre>
            <button className="btn-ghost mt-2 h-9 px-3" onClick={() => copy('form', snippet)}><Copy className="h-4 w-4" /> {copied === 'form' ? 'Copied' : 'Copy code'}</button>
          </>
        )}
        <p className="mt-3 text-xs text-slate-500">Facebook and Instagram Lead Ads import arrives with the Meta connection (Phase 2).</p>
      </div>
    </div>
  );
}
