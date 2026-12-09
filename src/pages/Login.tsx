import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight, BarChart3, CalendarClock, CheckCircle2, Loader2, Lock, MessageSquareText, ShieldCheck,
  Sparkles, Target, UploadCloud, Users, Send, Eye, EyeOff,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { auth } from '../lib/neon';
import { PLATFORMS } from '../lib/constants';
import { BrandIcon } from '../components/BrandIcons';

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
  // Forgot password: email a 6-digit code, then set a new password with it.
  const [reset, setReset] = useState<null | 'email' | 'code'>(null);
  const [code, setCode] = useState('');
  const [note, setNote] = useState<string | null>(null);

  const fail = (x: unknown, fb: string) => {
    const m = (x as { error?: { message?: string } })?.error?.message ?? (x as { message?: string })?.message;
    setError(m || fb);
  };
  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true); setError(null); setNote(null);
    try {
      const a = auth as unknown as { forgetPassword: { emailOtp: (b: { email: string }) => Promise<{ error?: { message?: string } | null }> } };
      const r = await a.forgetPassword.emailOtp({ email: email.trim() });
      if (r?.error) throw r;
      setReset('code'); setNote(`If ${email.trim()} has an account, a 6-digit code is on its way. Check your inbox and spam folder.`);
    } catch (x) { fail(x, 'Could not send the code. Try again.'); } finally { setBusy(false); }
  };
  const doReset = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const a = auth as unknown as { emailOtp: { resetPassword: (b: { email: string; otp: string; password: string }) => Promise<{ error?: { message?: string } | null }> } };
      const r = await a.emailOtp.resetPassword({ email: email.trim(), otp: code.trim(), password });
      if (r?.error) throw r;
      await signIn(email.trim(), password);
    } catch (x) { fail(x, 'That code did not work. Check it or send a new one.'); } finally { setBusy(false); }
  };

  if (reset) return (
    <div ref={innerRef} id="auth" className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-lift sm:p-8">
      <h2 className="font-display text-2xl font-extrabold text-navy-900">Reset your password</h2>
      <p className="mt-1 text-sm text-slate-500">{reset === 'email' ? "Enter your email and we'll send you a 6-digit code." : 'Enter the code from the email and choose a new password.'}</p>
      <form onSubmit={reset === 'email' ? sendCode : doReset} className="mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="remail">Email</label>
          <input id="remail" type="email" required className="input py-2.5" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" disabled={reset === 'code'} />
        </div>
        {reset === 'code' && (<>
          {note && <p className="rounded-lg bg-navy-50 px-3 py-2 text-sm text-navy-800">{note}</p>}
          <div>
            <label className="label" htmlFor="otp">Code from the email</label>
            <input id="otp" inputMode="numeric" autoComplete="one-time-code" required className="input py-2.5 tracking-[0.3em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="123456" />
          </div>
          <div>
            <label className="label" htmlFor="npw">New password</label>
            <div className="relative">
              <input id="npw" type={show ? 'text' : 'password'} required minLength={8} className="input py-2.5 pr-11" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-3 text-slate-400 hover:text-navy-700" aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </>)}
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-gold w-full h-12 text-base" disabled={busy}>
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} {reset === 'email' ? 'Send code' : 'Set new password & sign in'}
        </button>
      </form>
      <div className="mt-4 flex items-center justify-between text-sm font-semibold">
        <button type="button" className="text-navy-600 hover:underline" onClick={() => { setReset(null); setError(null); setNote(null); setPassword(''); }}>Back to sign in</button>
        {reset === 'code' && <button type="button" className="text-navy-600 hover:underline" disabled={busy} onClick={() => sendCode()}>Send a new code</button>}
      </div>
    </div>
  );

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
    <div ref={innerRef} id="auth" className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-lift sm:p-8">
      <div className="mb-6 flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {(['in', 'up'] as const).map((m) => (
          <button key={m} type="button" onClick={() => { setMode(m); setError(null); }}
            className={`flex-1 rounded-lg py-2 transition ${mode === m ? 'bg-white text-navy-900 shadow' : 'text-slate-500 hover:text-navy-800'}`}>
            {m === 'in' ? 'Sign in' : 'Create account'}
          </button>
        ))}
      </div>
      <h2 className="font-display text-2xl font-extrabold text-navy-900">{mode === 'in' ? 'Welcome back' : 'Start marketing smarter'}</h2>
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
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="pw">Password</label>
            {mode === 'in' && <button type="button" className="mb-1.5 text-sm font-semibold text-navy-600 hover:underline" onClick={() => { setReset('email'); setError(null); setPassword(''); setCode(''); }}>Forgot password?</button>}
          </div>
          <div className="relative">
            <input id="pw" type={show ? 'text' : 'password'} required minLength={8} className="input py-2.5 pr-11" value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'} placeholder={mode === 'up' ? 'At least 8 characters' : ''} />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-3 text-slate-400 hover:text-navy-700" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-gold w-full h-12 text-base" disabled={busy}>
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} {mode === 'in' ? 'Sign in' : 'Create my account'} {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
      <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400"><Lock className="h-3.5 w-3.5" /> Encrypted. We never ask for your social media passwords.</p>
    </div>
  );
}

const SAMPLE_CAPTIONS: Record<string, { label: string; text: string }> = {
  facebook: { label: 'Facebook · informative', text: 'New on the market: a 3-bedroom townhouse in East Legon with a private garden and secure parking. Book a viewing this weekend. Message us to reserve a slot.' },
  instagram: { label: 'Instagram · hook first', text: 'Home, but make it East Legon. 3 bedrooms, a private garden and room to grow. Tap the link in bio to book a viewing. #EastLegon #GhanaRealEstate' },
  tiktok: { label: 'TikTok · short hook', text: 'POV: you finally found a 3-bed townhouse in East Legon 🏡 Walk through it with us. Comment VIEWING and we will reach out.' },
  youtube: { label: 'YouTube · title + description', text: 'Tour: 3-Bedroom Townhouse in East Legon, Accra. Full walkthrough, neighbourhood tour and how to book a private viewing.' },
  linkedin: { label: 'LinkedIn · diaspora investor', text: 'Investing from abroad? This East Legon townhouse is listed for Ghanaians in the diaspora who want a managed, well-located asset back home. Ask for the full information pack.' },
  whatsapp: { label: 'WhatsApp · broadcast', text: 'Hello 👋 A new 3-bedroom townhouse in East Legon is now available. Reply VIEWING and we will share photos, a video tour and available slots.' },
};

/** Deterministic pseudo-random so the sample looks organic but never changes between loads. */
function series(seed: number, n: number, base: number, growth: number, noise: number, weekly = true) {
  let x = seed;
  const rnd = () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; };
  return Array.from({ length: n }, (_, i) => {
    const wk = weekly ? [0.82, 1, 1.05, 1.08, 1.12, 1.25, 1.18][i % 7] : 1;
    return Math.max(1, Math.round((base + growth * i) * wk * (1 + (rnd() - 0.5) * noise)));
  });
}
const cum = (a: number[]) => a.reduce<number[]>((o, v) => [...o, (o[o.length - 1] ?? 0) + v], []);
const DAYS = 28;
const LOCAL = series(7, DAYS, 520, 9, 0.28);
const DIASPORA = series(19, DAYS, 210, 12, 0.34);
const dayLabel = (i: number) => { const d = new Date(2026, 10, 9 + i); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

function Spark({ pts, color = '#E3A015' }: { pts: number[]; color?: string }) {
  const id = useId();
  const max = Math.max(...pts), min = Math.min(...pts);
  const xy = pts.map((v, i) => `${((i / (pts.length - 1)) * 100).toFixed(1)},${(30 - ((v - min) / (max - min || 1)) * 24).toFixed(1)}`);
  const last = xy[xy.length - 1].split(',');
  return (
    <svg viewBox="0 0 100 34" className="h-10 w-24 shrink-0 overflow-visible" aria-hidden>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".3" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <polygon points={`0,34 ${xy.join(' ')} 100,34`} fill={`url(#${id})`} />
      <polyline points={xy.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r="3" fill="#fff" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function EngagementChart() {
  const [W, setW] = useState(360);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(280, Math.round(el.clientWidth))));
    ro.observe(el); setW(Math.max(280, Math.round(el.clientWidth)));
    return () => ro.disconnect();
  }, []);
  const H = W < 480 ? 220 : 250, L = 34, B = 24, T = 8, R = 6;
  const [hover, setHover] = useState<number | null>(null);
  const maxV = Math.ceil(Math.max(...LOCAL, ...DIASPORA) / 200) * 200;
  const X = (i: number) => L + (i / (DAYS - 1)) * (W - L - R);
  const Y = (v: number) => T + (1 - v / maxV) * (H - T - B);
  const smooth = (d: number[]) => d.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const area = (d: number[]) => `${smooth(d)} L${X(DAYS - 1)},${H - B} L${X(0)},${H - B}Z`;
  const ticks = [0, 1, 2, 3, 4].map((i) => (maxV / 4) * i);
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.min(DAYS - 1, Math.max(0, Math.round(((px - L) / (W - L - R)) * (DAYS - 1)))));
  };
  return (
    <div className="relative w-full min-w-0 overflow-hidden" ref={wrap}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} className="block touch-pan-y select-none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label="Sample chart: daily engagement from local and diaspora buyers over four weeks">
        {ticks.map((t) => (
          <g key={t}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} stroke="#E8ECF2" /><text x={L - 6} y={Y(t) + 3.5} textAnchor="end" fontSize="10" fill="#94A3B8">{t >= 1000 ? `${t / 1000}k` : t}</text></g>
        ))}
        {[0, 9, 18, 27].map((i) => <text key={i} x={X(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === 27 ? 'end' : 'middle'} fontSize="10.5" fill="#94A3B8">{dayLabel(i)}</text>)}
        <defs>
          <linearGradient id="gLocal" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#E3A015" stopOpacity=".28" /><stop offset="1" stopColor="#E3A015" stopOpacity="0" /></linearGradient>
          <linearGradient id="gDia" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2563EB" stopOpacity=".2" /><stop offset="1" stopColor="#2563EB" stopOpacity="0" /></linearGradient>
        </defs>
        <path d={area(LOCAL)} fill="url(#gLocal)" /><path d={area(DIASPORA)} fill="url(#gDia)" />
        <path d={smooth(LOCAL)} fill="none" stroke="#E3A015" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
        <path d={smooth(DIASPORA)} fill="none" stroke="#2563EB" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && (
          <g>
            <line x1={X(hover)} x2={X(hover)} y1={T} y2={H - B} stroke="#0B1B3F" strokeOpacity=".25" strokeDasharray="3 3" />
            <circle cx={X(hover)} cy={Y(LOCAL[hover])} r="4.5" fill="#fff" stroke="#E3A015" strokeWidth="2.25" />
            <circle cx={X(hover)} cy={Y(DIASPORA[hover])} r="4.5" fill="#fff" stroke="#2563EB" strokeWidth="2.25" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-1 rounded-lg bg-navy-900 px-3 py-2 text-xs text-white shadow-xl" style={{ left: `${(X(hover) / W) * 100}%`, transform: `translateX(${hover > DAYS / 2 ? '-105%' : '5%'})` }}>
          <p className="font-semibold text-gold-200">{dayLabel(hover)}</p>
          <p className="mt-1 flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gold-400" /> Local: <b>{LOCAL[hover].toLocaleString()}</b></p>
          <p className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blue-400" /> Diaspora: <b>{DIASPORA[hover].toLocaleString()}</b></p>
        </div>
      )}
    </div>
  );
}

function ProductPreview({ platform }: { platform: string }) {
  const [approved, setApproved] = useState(false);
  const cap = SAMPLE_CAPTIONS[platform];
  const kpis = [
    { label: 'Total reach', value: '24.8K', delta: '+18%', pts: cum(series(3, 21, 600, 14, 0.3)) },
    { label: 'Qualified enquiries', value: '64', delta: '+12%', pts: cum(series(11, 21, 1.2, 0.09, 0.9, false)) },
    { label: 'Booked viewings', value: '11', delta: '+3', pts: cum(series(5, 21, 0.6, 0.06, 1.2, false)) },
  ];
  return (
    <div className="relative mx-auto w-full max-w-5xl">
      <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-gold-400/30 via-transparent to-navy-500/30 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl shadow-navy-900/20">
        <div className="flex items-center gap-1.5 border-b bg-white px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
          <span className="ml-3 truncate text-xs font-semibold text-slate-500">3-bed townhouse, East Legon <span className="font-normal text-slate-400">· campaign overview</span></span>
          <span className="ml-auto shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">Sample data</span>
        </div>
        <div className="grid gap-3 p-3 sm:gap-4 sm:p-6 md:grid-cols-3">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-xl border bg-white p-4">
              <p className="text-xs font-medium text-slate-500">{k.label}</p>
              <div className="mt-2 flex items-end justify-between">
                <div><p className="font-display text-3xl font-extrabold tracking-tight text-navy-900">{k.value}</p><p className="text-xs font-semibold text-emerald-600">▲ {k.delta} vs last week</p></div>
                <Spark pts={k.pts} />
              </div>
            </div>
          ))}
          <div className="min-w-0 rounded-xl border bg-white p-4 md:col-span-2">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-navy-900">Daily buyer engagement · last 4 weeks</p>
              <div className="flex gap-3 text-xs text-slate-600">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-gold-500" /> Local (Ghana)</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Diaspora</span>
              </div>
            </div>
            <EngagementChart />
          </div>
          <div className="flex flex-col rounded-xl border border-gold-200 bg-gradient-to-br from-white to-gold-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><Sparkles className="h-4 w-4 text-gold-500" /> AI caption</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{approved ? 'Approved' : 'Pending approval'}</span>
            </div>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{cap.label}</p>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-700">{cap.text}</p>
            <button onClick={() => setApproved(!approved)} className={`mt-4 w-full rounded-lg py-2 text-sm font-semibold transition ${approved ? 'bg-slate-100 text-slate-600' : 'bg-gradient-to-b from-gold-300 to-gold-500 text-navy-900 hover:brightness-105'}`}>
              {approved ? 'Demo only, nothing was published' : 'Approve & Publish'}
            </button>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">Sample listing and figures for illustration. Your dashboard shows only your real data.</p>
    </div>
  );
}

function Section({ id, eyebrow, title, sub, children, tone = 'light' }: { id?: string; eyebrow: string; title: string; sub?: string; children: ReactNode; tone?: 'light' | 'navy' }) {
  return (
    <section id={id} className={tone === 'navy' ? 'bg-canvas py-20' : 'py-20'}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-gold-600">{eyebrow}</p>
        <h2 className={`mx-auto mt-3 max-w-2xl text-center font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl `}>{title}</h2>
        {sub && <p className={`mx-auto mt-4 max-w-2xl text-center text-slate-600`}>{sub}</p>}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

export default function Login() {
  const authRef = useRef<HTMLDivElement>(null);
  const [platform, setPlatform] = useState('instagram');
  const goAuth = () => authRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return (
    <div className="min-h-screen overflow-x-hidden bg-white">
      {/* Hero */}
      <header className="relative overflow-hidden bg-white" style={{ backgroundImage: 'radial-gradient(40rem 26rem at 90% 0%, rgba(30,91,224,.08), transparent), radial-gradient(36rem 26rem at 0% 100%, rgba(245,183,42,.12), transparent)' }}>
        <div className="pointer-events-none absolute inset-0 opacity-[.05]" style={{ backgroundImage: 'linear-gradient(#06173F 1px, transparent 1px), linear-gradient(90deg, #06173F 1px, transparent 1px)', backgroundSize: '48px 48px', maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)' }} />
        <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <img src="./logo.png" alt="JLn AudAssist logo" width={512} height={512} className="h-12 w-12 drop-shadow-[0_6px_14px_rgba(30,91,224,.35)]" />
            <div className="leading-tight"><p className="font-display text-lg font-extrabold tracking-tight text-navy-900">JLn <span className="text-gold-500">AudAssist</span></p>
              <p className="hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 sm:block">Real estate marketing</p></div>
          </div>
          <button onClick={goAuth} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy-900 shadow-sm transition hover:border-slate-300">Sign in</button>
        </nav>

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-4 sm:px-8 lg:grid-cols-[1.15fr_.85fr] lg:pb-28 lg:pt-14">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-200 bg-gold-50 px-3 py-1 text-xs font-semibold text-gold-700">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-500" /> Built for real estate marketers in Ghana
            </span>
            <h1 className="mt-4 font-display text-[2.15rem] font-extrabold leading-[1.08] tracking-[-0.02em] text-navy-900 sm:text-5xl lg:text-6xl">
              Upload once.<br />Publish everywhere.<br /><span className="bg-gradient-to-r from-gold-500 to-gold-600 bg-clip-text text-transparent">Turn views into viewings.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              You already have the videos, flyers and photos. JLn AudAssist writes the captions, finds the right buyers, publishes to your accounts and tracks every enquiry, from one workspace.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => { goAuth(); }} className="btn-gold px-6 h-12 text-base">Get started free <ArrowRight className="h-4 w-4" /></button>
              <button onClick={() => document.getElementById('preview')?.scrollIntoView({ behavior: 'smooth' })} className="rounded-xl border border-slate-200 bg-white px-6 h-12 text-base font-semibold text-navy-900 shadow-sm transition hover:border-slate-300">Try a sample listing</button>
            </div>
            <ul className="mt-6 grid gap-2.5 text-sm text-slate-700 sm:grid-cols-2">
              {['AI captions for 6 platforms', 'Audiences for Ghana and the diaspora', 'You approve before anything goes live', 'Leads tracked to a signed deal'].map((x) => (
                <li key={x} className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 shrink-0 text-gold-500" /> {x}</li>
              ))}
            </ul>
            <div className="mt-6">
              <p className="mb-2 text-xs text-slate-500">Tap a platform to see how a listing caption adapts</p>
              <div className="flex flex-wrap items-center gap-2" role="tablist">
                {PLATFORMS.map((p) => (
                  <button key={p.id} role="tab" aria-selected={platform === p.id} aria-label={p.name} title={p.name} onClick={() => setPlatform(p.id)} onMouseEnter={() => setPlatform(p.id)}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-white transition hover:scale-110 ${platform === p.id ? 'ring-2 ring-gold-400 ring-offset-2 ring-offset-white' : 'shadow-sm'}`} style={{ background: p.id === 'tiktok' ? '#000' : p.id === 'instagram' ? 'linear-gradient(45deg,#F58529,#DD2A7B 50%,#8134AF)' : p.color }}>
                    <BrandIcon id={p.id} className="h-5 w-5" />
                  </button>
                ))}
              </div>
              <div className="mt-3 max-w-xl rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-sm" aria-live="polite">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gold-600">{SAMPLE_CAPTIONS[platform].label}</p>
                <p className="mt-1 leading-relaxed">{SAMPLE_CAPTIONS[platform].text}</p>
              </div>
            </div>
          </div>
          <div className="animate-fade-up [animation-delay:150ms]"><AuthCard innerRef={authRef} /></div>
        </div>
      </header>

      {/* Product preview overlapping the hero */}
      <div id="preview" className="relative scroll-mt-6 px-5 sm:px-8"><ProductPreview platform={platform} /></div>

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
              <div key={f.t} className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-card transition hover:-translate-y-1 hover:border-gold-300">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-b from-gold-300 to-gold-500 text-navy-900"><Icon className="h-5 w-5" /></span>
                <p className="mt-4 font-display text-lg font-bold text-navy-900">{f.t}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.d}</p>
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
          <button onClick={goAuth} className="btn-gold mt-8 px-8 h-12 text-base">Get started free <ArrowRight className="h-4 w-4" /></button>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-sm text-slate-500 sm:flex-row sm:px-8">
          <div className="flex items-center gap-3"><img src="./logo.png" alt="" className="h-9 w-9" /><span className="font-display text-base font-bold text-navy-900">JLn <span className="text-gold-500">AudAssist</span></span></div>
          <p>Upload. Caption. Target. Publish. Generate Leads.</p>
        </div>
      </footer>
    </div>
  );
}
