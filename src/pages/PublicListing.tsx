import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BedDouble, Building2, CheckCircle2, Loader2, MapPin, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react';
import { API_URL } from '../lib/neon';
import { BrandIcon } from '../components/BrandIcons';
import { formatMoney } from '../components/ui';

interface Listing {
  title: string;
  description: string | null;
  property: { name: string | null; location: string | null; type: string | null; price: number | null; currency: string; bedrooms: number | null; features: string[] };
  agent: { name: string | null; whatsapp: string | null; phone: string | null; contact: string | null };
  media: { id: string; kind: string; mime: string | null; name: string; url: string }[];
}

function visitorId() {
  try {
    let v = localStorage.getItem('jln_vid');
    if (!v) { v = crypto.randomUUID(); localStorage.setItem('jln_vid', v); }
    return v;
  } catch { return null; }
}

/** The agent's own phone/browser (signed in to the app here before) is not counted as a visitor. */
const isOwner = () => { try { return localStorage.getItem('jln_owner') === '1'; } catch { return false; } };
const looksAutomated = () => navigator.webdriver || /bot|crawl|spider|headless|preview|facebookexternalhit/i.test(navigator.userAgent);

/** Count a visit only once a person has actually had the page on screen for ~2 seconds (skips prefetches and preloads). */
function countWhenSeen(send: () => void) {
  if (looksAutomated()) return () => {};
  let t: number | undefined;
  const arm = () => { if (document.visibilityState === 'visible' && t === undefined) t = window.setTimeout(() => { done(); send(); }, 2000); };
  const onVis = () => { if (document.visibilityState !== 'visible' && t !== undefined) { clearTimeout(t); t = undefined; } arm(); };
  const done = () => document.removeEventListener('visibilitychange', onVis);
  document.addEventListener('visibilitychange', onVis);
  arm();
  return () => { if (t !== undefined) clearTimeout(t); done(); };
}

async function post(path: string, body: unknown) {
  const r = await fetch(`${API_URL}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error ?? 'Something went wrong');
  return j;
}

export default function PublicListing() {
  // Links look like ".../?l=<slug>&src=facebook" (no "#", which apps treat as a hashtag); older "#/l/<slug>" links still work.
  const route = useParams();
  const [params] = useSearchParams();
  const top = new URLSearchParams(window.location.search);
  const slug = top.get('l') ?? route.slug ?? '';
  const src = top.get('src') ?? params.get('src') ?? 'direct';
  const [data, setData] = useState<Listing | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [slide, setSlide] = useState(0);
  const formRef = useRef<HTMLDivElement>(null);
  const vid = useRef(visitorId());

  useEffect(() => {
    let stop = () => {};
    let live = true;
    fetch(`${API_URL}/public/listing/${slug}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'Listing not found'); return j as Listing; })
      .then((l) => {
        if (!live) return;
        setData(l); document.title = `${l.title} · JLn AudAssist`;
        stop = countWhenSeen(() => post('/public/event', { slug, kind: 'visit', src, visitor: vid.current, owner: isOwner() }).catch(() => {}));
      })
      .catch((e) => live && setErr(e.message));
    return () => { live = false; stop(); };
  }, [slug, src]);

  if (err) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas p-6 text-center">
      <img src="./logo.png" alt="" className="h-14 w-14" />
      <p className="text-lg font-bold text-navy-900">{err}</p>
      <p className="text-sm text-slate-500">The link may have expired or been taken down by the agent.</p>
    </div>
  );
  if (!data) return <div className="flex min-h-screen items-center justify-center bg-canvas"><Loader2 className="h-6 w-6 animate-spin text-navy-600" /></div>;

  const { property: p, agent, media } = data;
  const price = formatMoney(p.price, p.currency);
  const pageUrl = window.location.href;
  const waText = `Hello${agent.name ? ` ${agent.name}` : ''}, I'm interested in "${data.title}"${p.location ? ` in ${p.location}` : ''}. ${pageUrl}`;
  const waHref = agent.whatsapp ? `https://wa.me/${agent.whatsapp}?text=${encodeURIComponent(waText)}` : null;
  const track = (kind: 'whatsapp_click' | 'call_click') => post('/public/event', { slug, kind, src, visitor: vid.current, owner: isOwner() }).catch(() => {});
  const goForm = () => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="min-h-screen bg-canvas pb-28">
      <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-slate-200/70 bg-white/90 px-4 py-3 backdrop-blur-xl">
        <img src="./logo.png" alt="" className="h-8 w-8" />
        <p className="truncate text-sm font-bold text-navy-900">{agent.name ?? 'Property listing'}</p>
      </header>

      <div className="mx-auto max-w-3xl">
        {media.length > 0 && (
          <div className="relative bg-navy-950">
            <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto" onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
              {media.map((m) => (
                <div key={m.id} className="aspect-[4/3] w-full shrink-0 snap-center sm:aspect-video">
                  {m.mime?.startsWith('video/')
                    ? <video src={m.url} controls playsInline preload="metadata" className="h-full w-full object-contain" />
                    : <img src={m.url} alt={m.name} className="h-full w-full object-cover" loading="lazy" />}
                </div>
              ))}
            </div>
            {media.length > 1 && (
              <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
                {media.map((m, i) => <span key={m.id} className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`} />)}
              </div>
            )}
          </div>
        )}

        <div className="space-y-4 p-4 sm:p-6">
          <section className="card p-5">
            {p.type && <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-600">{p.type}</p>}
            <h1 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">{data.title}</h1>
            {p.location && <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600"><MapPin className="h-4 w-4 text-navy-500" /> {p.location}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {price && <span className="rounded-xl bg-navy-900 px-3.5 py-2 text-lg font-extrabold text-white">{price}</span>}
              {p.bedrooms != null && <span className="inline-flex items-center gap-1.5 rounded-xl bg-navy-50 px-3 py-2 text-sm font-semibold text-navy-800"><BedDouble className="h-4 w-4" /> {p.bedrooms} bedroom{p.bedrooms === 1 ? '' : 's'}</span>}
              {p.type && <span className="inline-flex items-center gap-1.5 rounded-xl bg-navy-50 px-3 py-2 text-sm font-semibold text-navy-800"><Building2 className="h-4 w-4" /> {p.type}</span>}
            </div>
            {data.description && <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{data.description}</p>}
            {p.features.length > 0 && (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {p.features.map((f) => <li key={f} className="flex items-start gap-2 text-sm text-slate-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {f}</li>)}
              </ul>
            )}
          </section>

          <div ref={formRef} className="scroll-mt-20"><EnquiryForm slug={slug} src={src} visitor={vid.current} /></div>

          {(agent.name || agent.contact) && (
            <section className="card p-5 text-sm">
              <p className="font-bold text-navy-900">{agent.name ?? 'Contact'}</p>
              {agent.contact && <p className="mt-1 whitespace-pre-line text-slate-600">{agent.contact}</p>}
              {agent.phone && <a href={`tel:${agent.phone}`} onClick={() => track('call_click')} className="btn-ghost mt-3 h-10"><Phone className="h-4 w-4" /> Call {agent.phone}</a>}
            </section>
          )}
          <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-xs text-slate-400"><ShieldCheck className="h-3.5 w-3.5" /> Listing shared with JLn AudAssist</p>
        </div>
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 pt-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl gap-3">
          {waHref && (
            <a href={waHref} target="_blank" rel="noreferrer" onClick={() => track('whatsapp_click')} className="btn h-12 flex-1 bg-[#25D366] text-base text-white shadow-sm hover:brightness-95">
              <BrandIcon id="whatsapp" className="h-5 w-5" /> Chat on WhatsApp
            </a>
          )}
          <button onClick={goForm} className={`btn-gold h-12 text-base ${waHref ? 'px-5' : 'flex-1'}`}><MessageCircle className="h-5 w-5" /> Enquire</button>
        </div>
      </div>
    </div>
  );
}

function EnquiryForm({ slug, src, visitor }: { slug: string; src: string; visitor: string | null }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', message: 'I would like to book a viewing.', consent: false, website: '' });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { await post('/public/enquiry', { ...f, slug, src, visitor }); setDone(true); } catch (x) { setErr(x instanceof Error ? x.message : 'Could not send'); } finally { setBusy(false); }
  };

  if (done) return (
    <section className="card flex flex-col items-center p-6 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><CheckCircle2 className="h-6 w-6" /></span>
      <p className="mt-3 text-lg font-bold text-navy-900">Enquiry sent</p>
      <p className="mt-1 text-sm text-slate-600">The agent has your details and will contact you soon.</p>
    </section>
  );

  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="text-lg font-extrabold">Enquire or book a viewing</h2>
      <input className="input" placeholder="Your name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
      <div className="grid gap-3 sm:grid-cols-2">
        <input className="input" placeholder="Phone / WhatsApp" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" />
        <input className="input" placeholder="Email (optional)" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
      </div>
      <textarea className="input min-h-[90px]" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
      <input tabIndex={-1} aria-hidden className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
      <label className="flex items-start gap-2 text-xs text-slate-600">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-navy-700" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} />
        I agree to be contacted about this property. My details are shared only with this agent.
      </label>
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <button className="btn-navy h-12 w-full text-base" disabled={busy}>{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />} Send enquiry</button>
    </form>
  );
}
