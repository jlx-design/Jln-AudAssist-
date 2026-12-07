import { useState, type FormEvent } from 'react';
import { Loader2, UploadCloud, Sparkles, Target, Send, Users } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

export default function Login() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  const steps = [
    { icon: <UploadCloud className="h-4 w-4" />, t: 'Upload' },
    { icon: <Sparkles className="h-4 w-4" />, t: 'Caption' },
    { icon: <Target className="h-4 w-4" />, t: 'Target' },
    { icon: <Send className="h-4 w-4" />, t: 'Publish' },
    { icon: <Users className="h-4 w-4" />, t: 'Generate Leads' },
  ];

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-navy-500/30 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <img src="./logo.png" alt="" className="h-16 w-16 rounded-2xl" />
          <p className="font-display text-3xl font-bold text-white">JLn <span className="text-gold-300">AudAssist</span></p>
        </div>
        <div className="relative">
          <h1 className="font-display text-5xl font-bold leading-tight text-white">
            Market luxury property<br /><span className="text-gold-300">from one workspace.</span>
          </h1>
          <p className="mt-4 max-w-md text-slate-300">
            Upload your existing videos, flyers and photos. Get platform-ready captions, pick the right audience,
            and publish to your connected accounts, then track every enquiry.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {steps.map((s, i) => (
              <span key={s.t} className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-white/5 px-3 py-1.5 text-sm text-gold-100">
                <span className="text-gold-300">{i + 1}</span> {s.icon} {s.t}
              </span>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-400">Built for real estate marketers in Ghana and the diaspora.</p>
      </div>

      <div className="flex items-center justify-center bg-slate-50 px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img src="./logo.png" alt="" className="h-12 w-12 rounded-xl" />
            <p className="font-display text-2xl font-bold text-navy-900">JLn <span className="text-gold-600">AudAssist</span></p>
          </div>
          <h2 className="font-display text-3xl font-bold">{mode === 'in' ? 'Welcome back' : 'Create your account'}</h2>
          <p className="mt-1 text-sm text-slate-500">Upload. Caption. Target. Publish. Generate Leads.</p>
          <div className="mt-8 space-y-4">
            {mode === 'up' && (
              <div>
                <label className="label" htmlFor="name">Full name</label>
                <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </div>
            )}
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <div>
              <label className="label" htmlFor="pw">Password</label>
              <input id="pw" type="password" required minLength={8} className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
            </div>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button className="btn-gold w-full py-2.5" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} {mode === 'in' ? 'Sign in' : 'Create account'}
            </button>
          </div>
          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === 'in' ? "Don't have an account? " : 'Already have an account? '}
            <button type="button" className="font-semibold text-gold-700 hover:underline" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(null); }}>
              {mode === 'in' ? 'Create one' : 'Sign in'}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
