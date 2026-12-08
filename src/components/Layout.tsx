import { useEffect, useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, UploadCloud, Sparkles, Target, CalendarDays, Megaphone, Share2, Users,
  BarChart3, Bot, Settings as SettingsIcon, X, LogOut, Plus, Grid2x2, ChevronRight, RefreshCw,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;
interface Item { to: string; label: string; short?: string; icon: Icon }

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Create',
    items: [
      { to: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
      { to: '/publish', label: 'Upload & Publish', short: 'Publish', icon: UploadCloud },
      { to: '/captions', label: 'AI Caption Generator', short: 'Captions', icon: Sparkles },
      { to: '/audience', label: 'Audience Targeting', short: 'Audience', icon: Target },
    ],
  },
  {
    title: 'Manage',
    items: [
      { to: '/calendar', label: 'Campaign Calendar', short: 'Calendar', icon: CalendarDays },
      { to: '/campaigns', label: 'Campaign Management', short: 'Campaigns', icon: Megaphone },
      { to: '/connections', label: 'Auto-post (optional)', short: 'Auto-post', icon: Share2 },
    ],
  },
  {
    title: 'Grow',
    items: [
      { to: '/leads', label: 'Leads & Enquiries', short: 'Leads', icon: Users },
      { to: '/analytics', label: 'Analytics & Reports', short: 'Analytics', icon: BarChart3 },
      { to: '/assistant', label: 'AI Marketing Assistant', short: 'Assistant', icon: Bot },
    ],
  },
];
const ALL: Item[] = [...GROUPS.flatMap((g) => g.items), { to: '/settings', label: 'Settings', icon: SettingsIcon }];

function currentItem(path: string) {
  return ALL.filter((i) => (i.to === '/' ? path === '/' : path.startsWith(i.to))).sort((a, b) => b.to.length - a.to.length)[0];
}

export function Logo({ compact = false, light = true }: { compact?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="./logo.png" alt="JLn AudAssist" width={40} height={40} className="h-10 w-10 drop-shadow-[0_4px_10px_rgba(30,91,224,.45)]" />
      {!compact && (
        <div className="leading-none">
          <p className={`font-display text-[17px] font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy-900'}`}>
            JLn <span className="text-gold-400">AudAssist</span>
          </p>
          <p className={`mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] ${light ? 'text-navy-300' : 'text-slate-400'}`}>Real estate marketing</p>
        </div>
      )}
    </div>
  );
}

function initials(name?: string | null, email?: string | null) {
  const src = (name || email || '?').trim();
  const parts = src.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

function Avatar({ size = 'h-9 w-9' }: { size?: string }) {
  const { user } = useAuth();
  return (
    <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 text-xs font-extrabold text-navy-900 ring-2 ring-white/80`}>
      {initials(user?.name, user?.email)}
    </span>
  );
}

function NavItem({ item, onNavigate }: { item: Item; onNavigate?: () => void }) {
  const I = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition ${
          isActive ? 'bg-white/[.09] text-white' : 'text-navy-200/80 hover:bg-white/[.05] hover:text-white'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute -left-4 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gold-400" />}
          <I className={`h-[18px] w-[18px] ${isActive ? 'text-gold-400' : 'text-navy-300 group-hover:text-white'}`} strokeWidth={2} />
          <span className="flex-1 truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth();
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-navy-900 px-4 pb-4 pt-5">
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-navy-500/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-gold-500/10 blur-3xl" />
      <div className="relative px-1"><Logo /></div>

      <Link to="/publish" onClick={onNavigate} className="btn-gold relative mt-6 w-full">
        <Plus className="h-4 w-4" strokeWidth={2.5} /> New campaign
      </Link>

      <nav className="no-scrollbar relative mt-6 flex-1 space-y-6 overflow-y-auto">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-navy-300/60">{g.title}</p>
            <div className="space-y-0.5">{g.items.map((i) => <NavItem key={i.to} item={i} onNavigate={onNavigate} />)}</div>
          </div>
        ))}
      </nav>

      <div className="relative mt-4 space-y-1 border-t border-white/10 pt-4">
        <NavItem item={{ to: '/settings', label: 'Settings', icon: SettingsIcon }} onNavigate={onNavigate} />
        <div className="flex items-center gap-3 rounded-xl bg-white/[.05] p-2.5">
          <Avatar />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.name || 'Your account'}</p>
            <p className="truncate text-xs text-navy-300">{user?.email}</p>
          </div>
          <button onClick={signOut} title="Sign out" aria-label="Sign out" className="rounded-lg p-2 text-navy-300 transition hover:bg-white/10 hover:text-white">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

const TABS: Item[] = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/publish', label: 'Publish', icon: Plus },
  { to: '/leads', label: 'Leads', icon: Users },
];

function BottomBar({ onMore, moreOpen }: { onMore: () => void; moreOpen: boolean }) {
  const loc = useLocation();
  const cur = currentItem(loc.pathname)?.to;
  const inTabs = TABS.some((t) => t.to === cur);
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 backdrop-blur-xl lg:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5">
        {TABS.slice(0, 2).map((t) => <Tab key={t.to} item={t} active={cur === t.to} />)}
        <Link to="/publish" className="-mt-6 flex flex-col items-center gap-1" aria-label="Upload and publish">
          <span className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-gold-300 to-gold-500 text-navy-900 shadow-glow ring-4 ring-white transition active:scale-95 ${cur === '/publish' ? 'scale-105' : ''}`}>
            <Plus className="h-6 w-6" strokeWidth={2.75} />
          </span>
          <span className={`text-[11px] font-semibold ${cur === '/publish' ? 'text-navy-800' : 'text-slate-500'}`}>Publish</span>
        </Link>
        <Tab item={TABS[3]} active={cur === TABS[3].to} />
        <button onClick={onMore} className="flex flex-col items-center gap-1 py-1.5">
          <Grid2x2 className={`h-[22px] w-[22px] ${moreOpen || !inTabs ? 'text-navy-700' : 'text-slate-400'}`} />
          <span className={`text-[11px] font-semibold ${moreOpen || !inTabs ? 'text-navy-800' : 'text-slate-500'}`}>More</span>
        </button>
      </div>
    </nav>
  );
}

function Tab({ item, active }: { item: Item; active: boolean }) {
  const I = item.icon;
  return (
    <Link to={item.to} className="flex flex-col items-center gap-1 py-1.5">
      <I className={`h-[22px] w-[22px] ${active ? 'text-navy-700' : 'text-slate-400'}`} strokeWidth={active ? 2.4 : 2} />
      <span className={`text-[11px] font-semibold ${active ? 'text-navy-800' : 'text-slate-500'}`}>{item.label}</span>
    </Link>
  );
}

function MoreSheet({ onClose }: { onClose: () => void }) {
  const { user, signOut } = useAuth();
  const loc = useLocation();
  const cur = currentItem(loc.pathname)?.to;
  return (
    <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={onClose} />
      <div className="pb-safe absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-[28px] bg-white px-4 pt-3 shadow-2xl animate-fade-up">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" />
        <div className="mb-4 flex items-center gap-3 px-1">
          <Avatar size="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-navy-900">{user?.name || 'Your account'}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-full bg-slate-100 p-2 text-slate-500"><X className="h-4 w-4" /></button>
        </div>
        {GROUPS.map((g) => (
          <div key={g.title} className="mb-4">
            <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{g.title}</p>
            <div className="grid grid-cols-3 gap-2">
              {g.items.map((i) => {
                const I = i.icon;
                const on = cur === i.to;
                return (
                  <Link key={i.to} to={i.to} onClick={onClose} className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition active:scale-95 ${on ? 'border-navy-200 bg-navy-50' : 'border-slate-100 bg-slate-50/70'}`}>
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${on ? 'bg-navy-700 text-gold-300' : 'bg-white text-navy-700 shadow-sm'}`}><I className="h-5 w-5" /></span>
                    <span className="text-[12px] font-semibold leading-tight text-navy-900">{i.short ?? i.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
        <div className="mb-3 divide-y divide-slate-100 rounded-2xl border border-slate-100">
          <Link to="/settings" onClick={onClose} className="flex items-center gap-3 px-4 py-3.5 text-sm font-semibold text-navy-900">
            <SettingsIcon className="h-5 w-5 text-slate-500" /> <span className="flex-1">Settings</span> <ChevronRight className="h-4 w-4 text-slate-300" />
          </Link>
          <button onClick={signOut} className="flex w-full items-center gap-3 px-4 py-3.5 text-sm font-semibold text-red-600">
            <LogOut className="h-5 w-5" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const [more, setMore] = useState(false);
  const loc = useLocation();
  const item = currentItem(loc.pathname);
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);
  // Mark this browser as the agent's own, so opening your listing links here isn't counted as a buyer visit.
  useEffect(() => { try { localStorage.setItem('jln_owner', '1'); } catch { /* private mode */ } }, []);

  // Refresh: re-mounting the page makes it fetch the latest data. Not on pages with a form in progress.
  const [rev, setRev] = useState(0);
  const [spin, setSpin] = useState(false);
  const canRefresh = !/^\/(publish|settings|captions|audience)/.test(loc.pathname);
  const refresh = () => { setRev((r) => r + 1); setSpin(true); window.setTimeout(() => setSpin(false), 700); };
  // Also refresh by itself when you come back to the app after a minute or more away.
  useEffect(() => {
    if (!canRefresh) return;
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 60_000) setRev((r) => r + 1);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [canRefresh]);
  const RefreshBtn = ({ dark }: { dark?: boolean }) => canRefresh ? (
    <button onClick={refresh} aria-label="Refresh" title="Get the latest numbers"
      className={dark ? 'flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white active:bg-white/20'
        : 'flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-navy-800 hover:bg-slate-50'}>
      <RefreshCw className={`h-4 w-4 ${spin ? 'animate-spin' : ''}`} />{!dark && 'Refresh'}
    </button>
  ) : null;

  return (
    <div className="min-h-screen lg:pl-[272px]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] lg:block"><Sidebar /></aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-navy-900 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] lg:hidden">
        <img src="./logo.png" alt="JLn AudAssist" className="h-9 w-9" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-300">JLn AudAssist</p>
          <p className="truncate font-display text-[17px] font-bold text-white">{item?.label ?? 'Dashboard'}</p>
        </div>
        <RefreshBtn dark />
        <button onClick={() => setMore(true)} aria-label="Account and menu"><Avatar /></button>
      </header>

      {/* Desktop top bar */}
      <header className="sticky top-0 z-20 hidden items-center gap-4 border-b border-slate-200/70 bg-canvas/80 px-10 py-3.5 backdrop-blur-xl lg:flex">
        <p className="text-sm text-slate-500">
          <span className="font-medium text-slate-400">Workspace</span>
          <ChevronRight className="mx-1 inline h-4 w-4 text-slate-300" />
          <span className="font-semibold text-navy-900">{item?.label ?? 'Dashboard'}</span>
        </p>
        <div className="ml-auto flex items-center gap-3">
          <RefreshBtn />
          {item?.to !== '/publish' && <Link to="/publish" className="btn-gold h-10"><Plus className="h-4 w-4" strokeWidth={2.5} /> New campaign</Link>}
          <Link to="/settings" aria-label="Settings"><Avatar /></Link>
        </div>
      </header>

      <main key={`${loc.pathname}:${rev}`} className="mx-auto max-w-7xl animate-fade-in px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
        <Outlet />
      </main>

      <BottomBar onMore={() => setMore(true)} moreOpen={more} />
      {more && <MoreSheet onClose={() => setMore(false)} />}
    </div>
  );
}
