import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight, BarChart3, CalendarClock, CheckCircle2, Loader2, Lock, MessageSquareText, ShieldCheck,
  Sparkles, Target, UploadCloud, Users, Send, Eye, EyeOff,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { PLATFORMS } from '../lib/constants';

const STEPS = [
  { icon: UploadCloud, t: 'Upload', d: 'Drop in the videos, flyers and photos you already have.' },
  { icon: Sparkles, t: 'Caption', d: 'AI writes platform-ready captions from your property facts.' },
  { icon: Target, t: 'Target', d: 'Pick buyers in Ghana, the diaspora and abroad.' },
  { icon: Send, t: 'Publish', d: 'Preview every post, then schedule or publish with one approval.' },
  { icon: Users, t: 'Generate leads', d: 'Collect enquiries and follow each one to a viewing.' },
];

const FEATURES = [
  { icon: MessageSquareText, t: 'Captions for every platform', d: 'Facebook, Instagram, TikTok, YouTube, LinkedIn and WhatsApp, in five styles from luxury to investor-focused.' },
  { icon: Target, t: 'Audiences that fit Ghana', d: 'Luxury buyers, first-time buyers, investors, the diaspora and international buyers, with location targeting.' },
  { icon: CalendarClock, t: 'Calendar & scheduling', d: 'Plan different posts for different platforms, edit or cancel anytime, and see every status clearly.' },
  { icon: Users, t: 'Lead pipeline', d: 'From new enquiry to viewing scheduled to converted, with notes, WhatsApp links and a website form.' },
  { icon: BarChart3, t: 'Honest analytics', d: 'Real figures from your own records and connected platforms. Nothing is estimated or invented.' },
  { icon: ShieldCheck, t: 'You stay in control', d: 'Nothing is published, spent or sent without your approval. No passwords are ever collected.' },
];

function AuthCard({ innerRef }: { innerRef: React.RefObject<HTMLDivElement | null> }) {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      if (mode === 'in') await signIn(email, password);
      else await signUp(name || email.split('@')[0], email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally { setBusy(false); }
  };

  return (
    <div ref={innerRef} id="auth" className="scroll-mt-24 rounded-3xl border border-white/15 bg-white p-6 shadow-2xl shadow-navy-950/40 sm:p-8">
      <div className="mb-6 flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {(['in', 'up'] as const).map((m) => (
          <button key={m} type="button" onClick={() => { setMode(m); setError(null); }}
            className={`flex-1 rounded-lg py-2 transition ${mode === m ? 'bg-white text-navy-900 shadow' : 'text-slate-500 hover:text-navy-800'}`}>
            {m === 'in' ? 'Sign in' : 'Create account'}
          </button>
        ))}
      </div>
      <h2 className="font-display text-2xl font-bold text-navy-900">{mode === 'in' ? 'Welcome back' : 'Start marketing smarter'}</h2>
      <p className="mt-1 text-sm text-slate-500">{mode === 'in' ? 'Sign in to your workspace.' : 'Free to start. No card needed.'}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === 'up' && (
          <div>
            <label className="label" htmlFor="name">Full name</label>
            <input id="name" className="input py-2.5" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="e.g. Ama Mensah" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" required className="input py-2.5" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@company.com" />
        </div>
        <div>
          <label className="label" htmlFor="pw">Password</label>
          <div className="relative">
            <input id="pw" type={show ? 'text' : 'password'} required minLength={8} className="input py-2.5 pr-11" value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'} placeholder={mode === 'up' ? 'At least 8 characters' : ''} />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-2.5 text-slate-400 hover:text-navy-700" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-gold w-full py-3 text-base" disabled={busy}>
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} {mode === 'in' ? 'Sign in' : 'Create my account'} {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
      <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400"><Lock className="h-3.5 w-3.5" /> Encrypted. We never ask for your social media passwords.</p>
    </div>
  );
}

/** Decorative product preview. Shapes only, no figures, so nothing here can be mistaken for real data. */
function ProductPreview() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-5xl animate-float">
      <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-gold-400/30 via-transparent to-navy-500/30 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl shadow-navy-900/20">
        <div className="flex items-center gap-1.5 border-b bg-white px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
          <span className="ml-3 h-4 w-40 rounded bg-slate-100" />
        </div>
        <div className="grid gap-4 p-4 sm:p-6 md:grid-cols-3">
          {[['bg-gold-200', 'M0 30 L20 22 L40 26 L60 12 L80 16 L100 4'], ['bg-blue-200', 'M0 26 L20 28 L40 18 L60 22 L80 10 L100 14'], ['bg-emerald-200', 'M0 28 L20 20 L40 24 L60 14 L80 18 L100 6']].map(([bg, d], i) => (
            <div key={i} className="rounded-xl border bg-white p-4">
              <div className="flex items-center gap-2"><span className={`h-7 w-7 rounded-lg ${bg}`} /><span className="h-3 w-24 rounded bg-slate-200" /></div>
              <div className="mt-4 flex items-end justify-between"><span className="h-7 w-16 rounded bg-navy-900/80" />
                <svg viewBox="0 0 100 34" className="h-9 w-24"><path d={d} fill="none" stroke="#C59A45" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </div>
            </div>
          ))}
          <div className="rounded-xl border bg-white p-4 md:col-span-2">
            <div className="mb-3 flex items-center justify-between"><span className="h-3.5 w-36 rounded bg-slate-200" /><span className="h-6 w-20 rounded-md bg-slate-100" /></div>
            <svg viewBox="0 0 400 120" className="h-36 w-full">
              {[20, 50, 80, 110].map((y) => <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="#E2E8F0" />)}
              <path d="M0 90 C40 80 60 50 100 56 S160 96 200 70 S270 30 300 44 S360 20 400 28 L400 120 L0 120Z" fill="#C59A45" fillOpacity=".12" />
              <path d="M0 90 C40 80 60 50 100 56 S160 96 200 70 S270 30 300 44 S360 20 400 28" fill="none" stroke="#C59A45" strokeWidth="3" strokeLinecap="round" />
              <path d="M0 80 C60 76 120 82 200 74 S320 62 400 58" fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="6 6" />
            </svg>
          </div>
          <div className="rounded-xl border border-gold-200 bg-gradient-to-br from-white to-gold-50 p-4">
            <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-gold-500" /><span className="h-3 w-20 rounded bg-slate-200" /></div>
            <div className="mt-4 space-y-2"><span className="block h-3 w-full rounded bg-slate-200" /><span className="block h-3 w-11/12 rounded bg-slate-200" /><span className="block h-3 w-3/4 rounded bg-slate-200" /></div>
            <div className="mt-5 flex gap-2"><span className="h-7 flex-1 rounded-lg bg-gradient-to-b from-gold-300 to-gold-500" /><span className="h-7 w-16 rounded-lg bg-slate-100" /></div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-slate-400">Illustration of the workspace. Your dashboard shows only your real data.</p>
    </div>
  );
}

function Section({ id, eyebrow, title, sub, children, tone = 'light' }: { id?: string; eyebrow: string; title: string; sub?: string; children: ReactNode; tone?: 'light' | 'navy' }) {
  return (
    <section id={id} className={tone === 'navy' ? 'bg-navy-900 py-20 text-white' : 'py-20'}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-gold-600">{eyebrow}</p>
        <h2 className={`mx-auto mt-3 max-w-2xl text-center font-display text-3xl font-bold leading-tight sm:text-4xl ${tone === 'navy' ? '!text-white' : ''}`}>{title}</h2>
        {sub && <p className={`mx-auto mt-4 max-w-2xl text-center ${tone === 'navy' ? 'text-slate-300' : 'text-slate-600'}`}>{sub}</p>}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

export default function Login() {
  const authRef = useRef<HTMLDivElement>(null);
  const goAuth = () => authRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <header className="relative overflow-hidden bg-navy-900" style={{ backgroundImage: 'radial-gradient(60rem 32rem at 85% -10%, rgba(212,174,94,.22), transparent), radial-gradient(44rem 32rem at -10% 30%, rgba(47,74,138,.55), transparent)' }}>
        <div className="pointer-events-none absolute inset-0 opacity-[.07]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '48px 48px', maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)' }} />
        <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <img src="./logo.png" alt="" className="h-11 w-11 rounded-xl" />
            <div className="leading-tight"><p className="font-display text-lg font-bold text-white">JLn <span className="text-gold-300">AudAssist</span></p>
              <p className="hidden text-[10px] uppercase tracking-[0.2em] text-gold-200/70 sm:block">Real estate marketing</p></div>
          </div>
          <button onClick={goAuth} className="rounded-lg border border-gold-300/40 px-4 py-2 text-sm font-semibold text-gold-200 transition hover:bg-gold-300/10">Sign in</button>
        </nav>

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 sm:px-8 lg:grid-cols-[1.15fr_.85fr] lg:pb-28 lg:pt-14">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-300/30 bg-white/5 px-3 py-1 text-xs font-semibold text-gold-200">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-300" /> Built for real estate marketers in Ghana
            </span>
            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.1] !text-white sm:text-5xl lg:text-6xl">
              Upload once.<br />Publish everywhere.<br /><span className="bg-gradient-to-r from-gold-200 to-gold-400 bg-clip-text text-transparent">Turn views into viewings.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              You already have the videos, flyers and photos. JLn AudAssist writes the captions, finds the right buyers, publishes to your accounts and tracks every enquiry, from one workspace.
            </p>
            <ul className="mt-8 grid gap-3 text-sm text-slate-200 sm:grid-cols-2">
              {['AI captions for 6 platforms', 'Audiences for Ghana and the diaspora', 'You approve before anything goes live', 'Leads tracked to a signed deal'].map((x) => (
                <li key={x} className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 shrink-0 text-gold-300" /> {x}</li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap items-center gap-2">
              {PLATFORMS.map((p) => (
                <span key={p.id} title={p.name} className="flex h-9 w-9 items-center justify-center rounded-xl text-[11px] font-bold text-white ring-1 ring-white/20" style={{ background: p.color }}>{p.short}</span>
              ))}
              <span className="ml-2 text-xs text-slate-400">Official integrations</span>
            </div>
          </div>
          <div className="animate-fade-up [animation-delay:150ms]"><AuthCard innerRef={authRef} /></div>
        </div>
      </header>

      {/* Product preview overlapping the hero */}
      <div className="relative -mt-10 px-5 sm:px-8 lg:-mt-16"><ProductPreview /></div>

      {/* How it works */}
      <Section id="how" eyebrow="How it works" title="From finished creative to qualified leads in five steps" sub="No design tools, no switching between apps. You bring the materials, we handle the marketing and publishing.">
        <ol className="grid gap-4 md:grid-cols-5">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <li key={s.t} className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:-translate-y-1 hover:border-gold-300">
                <span className="absolute right-4 top-4 font-display text-3xl font-bold text-gold-200">{i + 1}</span>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-gold-300"><Icon className="h-5 w-5" /></span>
                <p className="mt-4 font-display text-lg font-bold text-navy-900">{s.t}</p>
                <p className="mt-1 text-sm text-slate-600">{s.d}</p>
              </li>
            );
          })}
        </ol>
      </Section>

      {/* Features */}
      <Section tone="navy" eyebrow="Everything in one place" title="Premium tools for premium property" sub="Designed around how Ghanaian real estate teams actually sell: WhatsApp-first, diaspora-aware and approval-driven.">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.t} className="rounded-2xl border border-white/10 bg-white/[.04] p-6 transition hover:border-gold-300/40 hover:bg-white/[.07]">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-b from-gold-300 to-gold-500 text-navy-900"><Icon className="h-5 w-5" /></span>
                <p className="mt-4 font-display text-lg font-bold text-white">{f.t}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.d}</p>
              </div>
            );
          })}
        </div>
      </Section>

      {/* Trust + CTA */}
      <section className="bg-gradient-to-b from-gold-50 to-white py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-8">
          <ShieldCheck className="mx-auto h-10 w-10 text-gold-500" />
          <h2 className="mt-4 font-display text-3xl font-bold sm:text-4xl">Honest by design</h2>
          <p className="mx-auto mt-4 max-w-2xl text-slate-600">
            Captions use only the facts you provide, so never an invented price or feature. Posts are marked published only when the platform confirms it. Sample data is always labelled. Lead handling follows Ghana's Data Protection Act.
          </p>
          <button onClick={goAuth} className="btn-gold mt-8 px-8 py-3 text-base">Get started free <ArrowRight className="h-4 w-4" /></button>
        </div>
      </section>

      <footer className="bg-navy-950 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-sm text-slate-400 sm:flex-row sm:px-8">
          <div className="flex items-center gap-3"><img src="./logo.png" alt="" className="h-8 w-8 rounded-lg" /><span className="font-display text-base text-white">JLn <span className="text-gold-300">AudAssist</span></span></div>
          <p>Upload. Caption. Target. Publish. Generate Leads.</p>
        </div>
      </footer>
    </div>
  );
}
