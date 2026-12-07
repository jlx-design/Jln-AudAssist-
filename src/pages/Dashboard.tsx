import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format, formatDistanceToNow, subDays } from 'date-fns';
import {
  Share2, Megaphone, CalendarClock, Users, UploadCloud, Activity, Lightbulb, ArrowRight, Percent, RefreshCw,
  MessageCircle, Globe, Building2,
} from 'lucide-react';
import { Card, DemoBadge, PlatformBadge, Spinner, StatusBadge } from '../components/ui';
import { DonutCard, HBarCard, InsightCard, KpiCard, TimeSeriesCard, dailyCounts, pctChange, SERIES } from '../components/charts';
import { db, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import { LEAD_STATUSES, platformById } from '../lib/constants';
import type { Campaign, Lead, ScheduledPost, SocialAccount } from '../lib/types';
import { useAuth } from '../auth/AuthProvider';

interface Data {
  accounts: SocialAccount[];
  campaigns: Campaign[];
  posts: ScheduledPost[];
  leads: (Lead & { properties?: { name: string } | null })[];
  activity: { id: string; kind: string; message: string; created_at: string }[];
  at: Date;
}

const sourceName = (s: string) => platformById(s)?.name.replace(/ (Page|Professional|Business)$/, '') ?? s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const inLast = (d: string | null | undefined, days: number, offset = 0) => {
  if (!d) return false;
  const t = new Date(d).getTime();
  return t > subDays(new Date(), days + offset).getTime() && t <= subDays(new Date(), offset).getTime();
};

export default function Dashboard() {
  const { user } = useAuth();
  const [tick, setTick] = useState(0);
  const { data, loading, error } = useAsync<Data>(async () => {
    const [accounts, campaigns, posts, leads, activity] = await Promise.all([
      db.from('social_accounts').select('*'),
      db.from('campaigns').select('*').order('created_at', { ascending: false }),
      db.from('scheduled_posts').select('*, campaigns(title, is_demo)').order('scheduled_at', { ascending: true }),
      db.from('leads').select('*, properties(name)').order('received_at', { ascending: false }),
      db.from('activity_log').select('*').order('created_at', { ascending: false }).limit(8),
    ]);
    return {
      accounts: must(accounts) as SocialAccount[], campaigns: must(campaigns) as Campaign[], posts: must(posts) as ScheduledPost[],
      leads: must(leads) as Data['leads'], activity: must(activity) as Data['activity'], at: new Date(),
    };
  }, [tick]);

  if (loading && !data) return <Spinner />;
  if (error || !data) return <p className="text-red-600">{error}</p>;

  const { leads, posts, accounts, campaigns } = data;
  const connected = accounts.filter((a) => a.status === 'connected');
  const published = posts.filter((p) => p.status === 'published');
  const scheduled = posts.filter((p) => p.status === 'scheduled');
  const manual = posts.filter((p) => p.status === 'manual_required');
  const converted = leads.filter((l) => l.status === 'converted');
  const hasDemo = leads.some((l) => l.is_demo) || campaigns.some((c) => c.is_demo);
  const demoLeads = leads.some((l) => l.is_demo);

  const spark = (dates: (string | null)[]) => dailyCounts(dates, 14).map((b) => b.value);
  const leads30 = leads.filter((l) => inLast(l.received_at, 30)).length;
  const leadsPrev = leads.filter((l) => inLast(l.received_at, 30, 30)).length;
  const pub30 = published.filter((p) => inLast(p.published_at, 30)).length;
  const pubPrev = published.filter((p) => inLast(p.published_at, 30, 30)).length;
  const convRate = leads.length ? (converted.length / leads.length) * 100 : 0;

  const bySource = Object.entries(leads.reduce<Record<string, number>>((m, l) => ((m[l.source] = (m[l.source] ?? 0) + 1), m), {}))
    .sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: sourceName(k), value: v, key: k }));
  const byStatus = LEAD_STATUSES.map((s) => ({ label: s.name, value: leads.filter((l) => l.status === s.id).length })).filter((r) => r.value > 0);

  // Insight from real lead data
  const recent = leads.filter((l) => inLast(l.received_at, 30));
  const recentBySource = Object.entries(recent.reduce<Record<string, number>>((m, l) => ((m[l.source] = (m[l.source] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const byProperty = Object.entries(recent.reduce<Record<string, number>>((m, l) => { const n = l.properties?.name; if (n) m[n] = (m[n] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const icons = [<MessageCircle className="h-4 w-4" />, <Globe className="h-4 w-4" />, <Building2 className="h-4 w-4" />];
  const insight = recent.length
    ? {
        headline: `${sourceName(recentBySource[0][0])} brought ${Math.round((recentBySource[0][1] / recent.length) * 100)}% of your enquiries in the last 30 days.`,
        body: `${recent.length} enquiries arrived in the last 30 days${leadsPrev ? `, ${leads30 >= leadsPrev ? 'up' : 'down'} from ${leadsPrev} the 30 days before` : ''}.${byProperty[0] ? ` “${byProperty[0][0]}” drew the most interest.` : ''}`,
        factors: recentBySource.slice(0, 3).map(([k, v], i) => ({ label: sourceName(k), value: `${Math.round((v / recent.length) * 100)}%`, pct: (v / recent.length) * 100, icon: icons[i] })),
        badge: demoLeads ? 'Includes demo data' : leads30 > leadsPrev ? 'Growing' : undefined,
      }
    : {
        headline: 'Insights appear once enquiries start coming in.',
        body: 'Publish a campaign and share your WhatsApp or website enquiry link. JLn AudAssist will show which channels and properties drive the most interest.',
        factors: [], badge: undefined,
      };

  const recs: { text: string; to: string; cta: string }[] = [];
  if (!campaigns.length) recs.push({ text: 'Start your first campaign: upload a video or flyer and let AI write the captions.', to: '/publish', cta: 'Upload & Publish' });
  if (!connected.length) recs.push({ text: 'No social accounts are connected yet, so posts are prepared for manual publishing.', to: '/connections', cta: 'Connect accounts' });
  const drafts = campaigns.filter((c) => c.status === 'draft' && !c.is_demo);
  if (drafts.length) recs.push({ text: `${drafts.length} campaign draft(s) are waiting for captions or approval.`, to: '/campaigns', cta: 'Review drafts' });
  if (manual.length) recs.push({ text: `${manual.length} post(s) need manual publishing. Captions are ready to copy.`, to: '/campaigns', cta: 'Open' });
  const newLeads = leads.filter((l) => l.status === 'new' && !l.is_demo);
  if (newLeads.length) recs.push({ text: `${newLeads.length} new enquiries haven't been contacted yet.`, to: '/leads', cta: 'Follow up' });
  if (campaigns.length && !campaigns.some((c) => c.audiences.includes('diaspora'))) recs.push({ text: 'Diaspora buyers are a major market for Ghana property. Consider adding them as an audience.', to: '/audience', cta: 'Audience targeting' });

  const upcoming = scheduled.filter((p) => p.scheduled_at && new Date(p.scheduled_at) > new Date()).slice(0, 5);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.14em] text-gold-600">{format(new Date(), 'EEEE, d MMMM')}</p>
          <h1 className="text-[26px] font-extrabold leading-tight sm:text-[32px]">Akwaaba{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          <p className="mt-1 text-sm text-slate-500">Your real estate marketing at a glance.</p>
        </div>
        <Link to="/publish" className="btn-ghost hidden sm:inline-flex lg:hidden"><UploadCloud className="h-4 w-4" /> Upload & Publish</Link>
      </div>
      {hasDemo && <p className="mb-4 flex items-center gap-2 text-xs text-fuchsia-700"><DemoBadge /> Some figures include demo data. You can remove it in Settings.</p>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="Enquiries & leads" value={leads.length.toLocaleString()} icon={<Users className="h-4 w-4" />} tint="bg-gold-100 text-gold-700" spark={spark(leads.map((l) => l.received_at))} change={pctChange(leads30, leadsPrev)} color={SERIES[0]} demo={demoLeads} />
        <KpiCard label="Posts published" value={published.length} icon={<Megaphone className="h-4 w-4" />} tint="bg-blue-100 text-navy-700" spark={spark(published.map((p) => p.published_at))} change={pctChange(pub30, pubPrev)} color={SERIES[1]} />
        <KpiCard label="Scheduled posts" value={scheduled.length} icon={<CalendarClock className="h-4 w-4" />} tint="bg-sky-100 text-sky-700" spark={dailyCounts(scheduled.map((p) => p.scheduled_at), 14, -14).map((b) => b.value)} color={SERIES[2]} />
        <KpiCard label="Connected accounts" value={`${connected.length}/6`} icon={<Share2 className="h-4 w-4" />} tint="bg-emerald-100 text-emerald-700" />
        <KpiCard label="Lead conversion" value={`${convRate.toFixed(1)}%`} icon={<Percent className="h-4 w-4" />} tint="bg-violet-100 text-violet-700" demo={demoLeads} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TimeSeriesCard
            title="Activity over time"
            series={[
              { key: 'leads', label: 'Enquiries', dates: leads.map((l) => l.received_at), color: SERIES[0] },
              { key: 'published', label: 'Posts published', dates: published.map((p) => p.published_at), color: SERIES[1] },
              { key: 'campaigns', label: 'Campaigns created', dates: campaigns.map((c) => c.created_at), color: SERIES[2] },
            ]}
          />
        </div>
        <InsightCard {...insight} footer={<Link to="/assistant" className="btn-ghost w-full">Ask the AI Marketing Assistant</Link>} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <HBarCard title="Leads by channel" rows={bySource} empty="No leads yet. Leads from forms, WhatsApp and your website appear here." action={<Link to="/leads" className="text-xs font-semibold text-gold-700">View all</Link>} />
        <DonutCard title="Leads by stage" rows={byStatus} centerLabel="Total leads" empty="Your pipeline stages show here once leads arrive." />
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-navy-900">Upcoming scheduled posts</h2>
            <Link to="/calendar" className="text-xs font-semibold text-gold-700">View all</Link>
          </div>
          {upcoming.length ? (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500"><th className="pb-2 font-medium">Campaign</th><th className="pb-2 font-medium">When</th><th className="pb-2 font-medium">Status</th></tr></thead>
              <tbody className="divide-y">
                {upcoming.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2"><span className="flex items-center gap-2"><PlatformBadge id={p.platform} /><span className="max-w-[8rem] truncate">{p.campaigns?.title}</span>{p.campaigns?.is_demo && <DemoBadge />}</span></td>
                    <td className="py-2 text-xs text-slate-500">{format(new Date(p.scheduled_at!), 'd MMM, HH:mm')}</td>
                    <td className="py-2"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="py-10 text-center text-sm text-slate-500">Nothing scheduled. Schedule posts from Upload & Publish.</p>}
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title={<span className="flex items-center gap-2"><Lightbulb className="h-4 w-4 text-gold-500" /> Recommendations</span>}>
          {recs.length ? (
            <ul className="space-y-3">
              {recs.slice(0, 4).map((r) => (
                <li key={r.text} className="rounded-lg bg-slate-50 p-3 text-sm">
                  <p>{r.text}</p>
                  <Link to={r.to} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-gold-700">{r.cta} <ArrowRight className="h-3 w-3" /></Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">You're all caught up.</p>}
        </Card>
        <Card className="xl:col-span-2" title={<span className="flex items-center gap-2"><Activity className="h-4 w-4" /> Recent publishing activity</span>}>
          {data.activity.length ? (
            <ul className="divide-y text-sm">
              {data.activity.map((a) => (
                <li key={a.id} className="flex justify-between gap-4 py-2"><span>{a.message}</span><span className="shrink-0 text-xs text-slate-400">{formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</span></li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">No activity yet.</p>}
        </Card>
      </div>

      <div className="mt-6 flex items-center justify-between text-xs text-slate-400">
        <span>Times shown in your local time. Reach and engagement appear under Analytics once platforms return insights.</span>
        <button onClick={() => setTick((t) => t + 1)} className="flex items-center gap-1 hover:text-navy-700">
          Data refreshed {formatDistanceToNow(data.at, { addSuffix: true })} <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </div>
  );
}
