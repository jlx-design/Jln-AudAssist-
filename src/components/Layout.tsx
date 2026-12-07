import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, UploadCloud, Sparkles, Target, CalendarDays, Megaphone, Share2, Users,
  BarChart3, Bot, Settings as SettingsIcon, Menu, X, LogOut,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

const NAV: { to: string; label: string; icon: ReactNode; primary?: boolean }[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/publish', label: 'Upload & Publish', icon: <UploadCloud className="h-4 w-4" />, primary: true },
  { to: '/captions', label: 'AI Caption Generator', icon: <Sparkles className="h-4 w-4" /> },
  { to: '/audience', label: 'Audience Targeting', icon: <Target className="h-4 w-4" /> },
  { to: '/calendar', label: 'Campaign Calendar', icon: <CalendarDays className="h-4 w-4" /> },
  { to: '/campaigns', label: 'Campaign Management', icon: <Megaphone className="h-4 w-4" /> },
  { to: '/connections', label: 'Social Media Connections', icon: <Share2 className="h-4 w-4" /> },
  { to: '/leads', label: 'Leads & Enquiries', icon: <Users className="h-4 w-4" /> },
  { to: '/analytics', label: 'Analytics & Reports', icon: <BarChart3 className="h-4 w-4" /> },
  { to: '/assistant', label: 'AI Marketing Assistant', icon: <Bot className="h-4 w-4" /> },
  { to: '/settings', label: 'Settings', icon: <SettingsIcon className="h-4 w-4" /> },
];

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <img src="./logo.png" alt="JLn AudAssist logo" className="h-10 w-10 rounded-xl" />
      {!compact && (
        <div className="leading-tight">
          <p className="font-display text-lg font-bold text-white">JLn <span className="text-gold-300">AudAssist</span></p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-gold-200/70">Real estate marketing</p>
        </div>
      )}
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth();
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-navy-900 via-navy-900 to-navy-950 px-4 py-5">
      <Logo />
      <nav className="mt-8 flex-1 space-y-1 overflow-y-auto">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                isActive
                  ? 'bg-gold-400/15 font-semibold text-gold-200 ring-1 ring-gold-400/30'
                  : n.primary
                    ? 'font-semibold text-gold-200 hover:bg-white/5'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            {n.icon}
            <span className="flex-1">{n.label}</span>
            {n.primary && <span className="rounded bg-gold-400 px-1.5 text-[9px] font-bold uppercase text-navy-900">Start</span>}
          </NavLink>
        ))}
      </nav>
      <div className="mt-4 border-t border-white/10 pt-4">
        <p className="truncate text-xs text-slate-400">{user?.email}</p>
        <button onClick={signOut} className="mt-2 flex items-center gap-2 text-sm text-slate-300 hover:text-gold-200">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  return (
    <div className="min-h-screen lg:pl-72">
      <aside className="fixed inset-y-0 left-0 hidden w-72 lg:block">
        <Sidebar />
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between bg-navy-900 px-4 py-3 lg:hidden">
        <Logo />
        <button aria-label="Open menu" onClick={() => setOpen(true)} className="rounded-lg p-2 text-gold-200 hover:bg-white/10">
          <Menu className="h-6 w-6" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 shadow-2xl">
            <button aria-label="Close menu" onClick={() => setOpen(false)} className="absolute right-3 top-4 z-10 rounded p-1 text-slate-300">
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
      <main key={loc.pathname} className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <Outlet />
      </main>
    </div>
  );
}
