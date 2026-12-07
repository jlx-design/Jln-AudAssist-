import { format, subDays } from 'date-fns';
import { Eye, MessageCircle, Megaphone, Users, Percent, Download } from 'lucide-react';
import { Card, Notice, PageHeader, PlatformBadge, Spinner } from '../components/ui';
import { DonutCard, HBarCard, KpiCard, TimeSeriesCard, dailyCounts, pctChange, SERIES } from '../components/charts';
import { db, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import { PLATFORMS, platformById } from '../lib/constants';
import type { Campaign, Lead, LinkEvent, ScheduledPost, SocialAccount } from '../lib/types';

const within = (d: string | null | undefined, from: Date, to = new Date()) => !!d && new Date(d) > from && new Date(d) <= to;

export default function Analytics() {
  const { data, loading } = useAsync(async () => {
    const [posts, leads, campaigns, accounts, events] = await Promise.all([
      db.from('scheduled_posts').select('*'), db.from('leads').select('*'), db.from('campaigns').select('*'), db.from('social_accounts').select('*'),
      db.from('link_events').select('id, campaign_id, kind, src, created_at').limit(10000),
    ]);
    return { posts: must(posts) as ScheduledPost[], leads: must(leads) as Lead[], campaigns: must(campaigns) as Campaign[], accounts: must(accounts) as SocialAccount[], events: (events.error ? [] : events.data ?? []) as LinkEvent[] };
  });
  if (loading || !data) return <Spinner />;
  const { posts, leads, campaigns, accounts, events } = data;
  const visits = events.filter((e) => e.kind === 'visit');
  const wa = events.filter((e) => e.kind === 'whatsapp_click');
  const enq = events.filter((e) => e.kind === 'enquiry');
  const published = posts.filter((p) => p.status === 'published');
  const connected = accounts.filter((a) => a.status === 'connected');
  const d30 = subDays(new Date(), 30), d60 = subDays(new Date(), 60), d7 = subDays(new Date(), 7);
  const demo = leads.some((l) => l.is_demo);

  const perPlatform = PLATFORMS.map((p) => ({
    p,
    published: published.filter((x) => x.platform === p.id).length,
    scheduled: posts.filter((x) => x.platform === p.id && x.status === 'scheduled').length,
    manual: posts.filter((x) => x.platform === p.id && x.status === 'manual_required').length,
    failed: posts.filter((x) => x.platform === p.id && x.status === 'failed').length,
    leads: leads.filter((l) => l.source === p.id).length,
    visits: visits.filter((e) => e.src === p.id).length,
    wa: wa.filter((e) => e.src === p.id).length,
    connected: connected.some((a) => a.platform === p.id),
  }));

  const byCampaign = campaigns.map((c) => ({ label: c.title, value: leads.filter((l) => l.campaign_id === c.id).length })).filter((r) => r.value).sort((a, b) => b.value - a.value).slice(0, 6);
  const postStatus = ['published', 'scheduled', 'manual_required', 'failed', 'cancelled'].map((s) => ({ label: s.replace('_', ' ').replace(/^\w/, (c) => c.toUpperCase()), value: posts.filter((p) => p.status === s).length })).filter((r) => r.value);

  const weekly = {
    from: format(d7, 'd MMM'), to: format(new Date(), 'd MMM yyyy'),
    published: published.filter((p) => within(p.published_at, d7)).length,
    leads: leads.filter((l) => within(l.received_at, d7)).length,
    converted: leads.filter((l) => l.status === 'converted' && within(l.received_at, d7)).length,
    campaigns: campaigns.filter((c) => within(c.created_at, d7)).length,
    manual: posts.filter((p) => p.status === 'manual_required').length,
    failed: posts.filter((p) => p.status === 'failed').length,
  };
  const reportText = `JLn AudAssist weekly marketing report (${weekly.from} – ${weekly.to})
${demo ? 'NOTE: includes demo data\n' : ''}
Campaigns created: ${weekly.campaigns}
Posts published (platform-confirmed or marked manual): ${weekly.published}
New enquiries: ${weekly.leads}
Leads converted: ${weekly.converted}
Posts ready to share: ${weekly.manual}
Listing visits: ${visits.filter((e) => within(e.created_at, d7)).length}
WhatsApp taps: ${wa.filter((e) => within(e.created_at, d7)).length}
Failed posts needing attention: ${weekly.failed}

By platform (all time):
${perPlatform.map((r) => `- ${r.p.name}: ${r.published} posts, ${r.visits} visits, ${r.wa} WhatsApp taps, ${r.leads} enquiries`).join('\n')}

Visits and enquiries are counted by your own listing pages. In-app reach and likes are not included.`;

  return (
    <div>
      <PageHeader title="Analytics & Reports" subtitle="Real numbers from your listing links and your own records. Nothing is estimated or invented." />
      {demo && <div className="mb-4"><Notice kind="warn">Lead figures include demo data. Remove it in Settings for real numbers only.</Notice></div>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <KpiCard label="Posts published" value={published.length} icon={<Megaphone className="h-4 w-4" />} tint="bg-blue-100 text-navy-700" spark={dailyCounts(published.map((p) => p.published_at), 14).map((b) => b.value)} color={SERIES[1]}
          change={pctChange(published.filter((p) => within(p.published_at, d30)).length, published.filter((p) => within(p.published_at, d60, d30)).length)} />
        <KpiCard label="Leads generated" value={leads.length} icon={<Users className="h-4 w-4" />} tint="bg-gold-100 text-gold-700" spark={dailyCounts(leads.map((l) => l.received_at), 14).map((b) => b.value)} demo={demo}
          change={pctChange(leads.filter((l) => within(l.received_at, d30)).length, leads.filter((l) => within(l.received_at, d60, d30)).length)} />
        <KpiCard label="Listing visits" value={visits.length} icon={<Eye className="h-4 w-4" />} tint="bg-emerald-100 text-emerald-700" spark={dailyCounts(visits.map((e) => e.created_at), 14).map((b) => b.value)} color="#10B981"
          change={pctChange(visits.filter((e) => within(e.created_at, d30)).length, visits.filter((e) => within(e.created_at, d60, d30)).length)} />
        <KpiCard label="WhatsApp taps" value={wa.length} icon={<MessageCircle className="h-4 w-4" />} tint="bg-green-100 text-green-700" spark={dailyCounts(wa.map((e) => e.created_at), 14).map((b) => b.value)} color="#25D366" />
        <KpiCard label="Visit → enquiry" value={visits.length ? `${((enq.length / visits.length) * 100).toFixed(1)}%` : '—'} icon={<Percent className="h-4 w-4" />} tint="bg-violet-100 text-violet-700" />
      </div>
      <p className="mt-2 text-xs text-slate-500">Visits, WhatsApp taps and enquiries are counted by your listing pages, tagged with the platform each link was shared on. In-app reach and likes are only visible inside each app unless you connect that account.</p>

      <div className="mt-6"><TimeSeriesCard title="Performance over time" series={[
        { key: 'leads', label: 'Enquiries', dates: leads.map((l) => l.received_at), color: SERIES[0] },
        { key: 'visits', label: 'Listing visits', dates: visits.map((e) => e.created_at), color: '#10B981' },
        { key: 'pub', label: 'Posts shared', dates: published.map((p) => p.published_at), color: SERIES[1] },
      ]} /></div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <HBarCard title="Leads by campaign" rows={byCampaign} empty="Leads linked to a campaign will show here." />
        <DonutCard title="Post outcomes" rows={postStatus} centerLabel="Total posts" empty="Approve a campaign to see post outcomes." />
      </div>

      <Card className="mt-6" title="Platform comparison">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="py-2">Platform</th><th>Posts shared</th><th>Ready to share</th><th>Visits</th><th>WhatsApp taps</th><th>Enquiries</th></tr></thead>
            <tbody className="divide-y">
              {perPlatform.map((r) => (
                <tr key={r.p.id}>
                  <td className="py-2.5"><span className="flex items-center gap-2"><PlatformBadge id={r.p.id} /> {r.p.name}</span></td>
                  <td>{r.published}</td><td>{r.manual}</td><td className="font-semibold">{r.visits}</td><td>{r.wa}</td><td className="font-semibold text-emerald-700">{r.leads}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-6" title={`Weekly report · ${weekly.from} – ${weekly.to}`} action={
        <button className="btn-ghost h-9 px-3" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([reportText], { type: 'text/plain' })); a.download = `jln-audassist-weekly-${format(new Date(), 'yyyy-MM-dd')}.txt`; a.click(); }}>
          <Download className="h-4 w-4" /> Download
        </button>}>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[['Campaigns', weekly.campaigns], ['Published', weekly.published], ['Enquiries', weekly.leads], ['Converted', weekly.converted], ['Ready to share', weekly.manual], ['Failed', weekly.failed]].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{k}</p><p className="font-display text-2xl font-bold text-navy-900">{v}</p></div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Leads with a platform as source: {platformById('whatsapp')?.name} and website enquiries are tracked from your capture links and forms.</p>
      </Card>
    </div>
  );
}
