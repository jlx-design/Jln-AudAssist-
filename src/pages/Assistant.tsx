import { useRef, useState } from 'react';
import { Bot, Loader2, Send, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Notice, PageHeader } from '../components/ui';
import { api, db, must } from '../lib/neon';
import type { Campaign, Lead, ScheduledPost } from '../lib/types';

interface Msg { role: 'user' | 'assistant'; content: string }

const PROMPTS = [
  'Which of my campaigns look underperforming, and what should I change?',
  'Suggest a 2-week posting schedule for my newest campaign.',
  'Which platforms suit a luxury villa video best?',
  'Write a short weekly summary of my marketing.',
];

async function buildContext() {
  const [c, p, l] = await Promise.all([
    db.from('campaigns').select('id, title, objective, status, platforms, audiences, target_locations, is_demo, created_at, properties(name, location, property_type, price, currency, bedrooms)').order('created_at', { ascending: false }).limit(15),
    db.from('scheduled_posts').select('campaign_id, platform, status, scheduled_at, published_at, last_error').limit(200),
    db.from('leads').select('campaign_id, source, status, received_at, is_demo').limit(500),
  ]);
  const campaigns = must(c) as unknown as Campaign[];
  const posts = must(p) as ScheduledPost[];
  const leads = must(l) as Lead[];
  return {
    today: new Date().toISOString().slice(0, 10),
    note: 'Counts come from the app database. No platform reach/engagement data is connected unless stated.',
    campaigns: campaigns.map((x) => ({
      ...x,
      posts: posts.filter((y) => y.campaign_id === x.id).map(({ platform, status, scheduled_at, published_at, last_error }) => ({ platform, status, scheduled_at, published_at, last_error })),
      leads: leads.filter((y) => y.campaign_id === x.id).length,
    })),
    leads_total: leads.length,
    leads_demo: leads.filter((x) => x.is_demo).length,
    leads_by_source: leads.reduce<Record<string, number>>((m, x) => ((m[x.source] = (m[x.source] ?? 0) + 1), m), {}),
    leads_by_status: leads.reduce<Record<string, number>>((m, x) => ((m[x.status] = (m[x.status] ?? 0) + 1), m), {}),
  };
}

export default function Assistant() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    const next = [...msgs, { role: 'user' as const, content: text.trim() }];
    setMsgs(next); setInput(''); setBusy(true); setErr(null);
    try {
      const context = await buildContext();
      const r = await api<{ reply: string }>('/assistant', { messages: next, context });
      setMsgs([...next, { role: 'assistant', content: r.reply }]);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Assistant unavailable'); } finally {
      setBusy(false); setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      <PageHeader title="AI Marketing Assistant" subtitle="Advice on timing, platforms, audiences and underperforming campaigns, based on your data." actions={<Link to="/settings" className="btn-ghost">Automation settings</Link>} />
      <div className="card flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {!msgs.length && (
            <div className="mx-auto max-w-xl py-8 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-gold-300"><Bot className="h-7 w-7" /></div>
              <p className="font-display text-xl font-bold">How can I help your marketing today?</p>
              <p className="mt-1 text-sm text-slate-500">The assistant reads your campaigns, posts and leads. It recommends; it never publishes, spends money or messages anyone.</p>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {PROMPTS.map((p) => <button key={p} onClick={() => send(p)} className="rounded-xl border border-slate-200 p-3 text-left text-sm hover:border-gold-400 hover:bg-gold-50">{p}</button>)}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}>
              {m.role === 'assistant' && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-gold-300"><Bot className="h-4 w-4" /></span>}
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${m.role === 'user' ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-800'}`}>{m.content}</div>
              {m.role === 'user' && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-200 text-navy-900"><User className="h-4 w-4" /></span>}
            </div>
          ))}
          {busy && <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Thinking…</div>}
          {err && <Notice kind="error">{err}</Notice>}
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t p-3">
          <input className="input" placeholder="Ask about your campaigns…" value={input} onChange={(e) => setInput(e.target.value)} />
          <button className="btn-gold" disabled={busy || !input.trim()}><Send className="h-4 w-4" /></button>
        </form>
      </div>
    </div>
  );
}
