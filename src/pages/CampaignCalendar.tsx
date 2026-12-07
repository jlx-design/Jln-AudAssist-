import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek, eachDayOfInterval } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DemoBadge, PageHeader, PlatformBadge, Spinner, StatusBadge } from '../components/ui';
import { db, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import type { ScheduledPost } from '../lib/types';

export default function CampaignCalendar() {
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [selected, setSelected] = useState<Date>(new Date());
  const { data, loading } = useAsync(async () => must(await db.from('scheduled_posts').select('*, campaigns(title, is_demo)').not('status', 'eq', 'cancelled')) as ScheduledPost[]);

  const when = (p: ScheduledPost) => (p.published_at ?? p.scheduled_at) ? new Date((p.published_at ?? p.scheduled_at)!) : null;
  const days = eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) });
  const on = (d: Date) => (data ?? []).filter((p) => { const w = when(p); return w && isSameDay(w, d); });
  const unscheduled = (data ?? []).filter((p) => !when(p));

  return (
    <div>
      <PageHeader title="Campaign Calendar" subtitle="Scheduled and published posts across all platforms." actions={<Link to="/publish" className="btn-gold">Schedule a campaign</Link>} />
      {loading ? <Spinner /> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <div className="card p-4">
            <div className="mb-4 flex items-center justify-between">
              <button className="btn-ghost px-2" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
              <h2 className="font-display text-xl font-bold">{format(month, 'MMMM yyyy')}</h2>
              <button className="btn-ghost px-2" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border bg-slate-200 text-xs">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="bg-slate-50 py-2 text-center font-semibold text-slate-500">{d}</div>)}
              {days.map((d) => {
                const items = on(d);
                const today = isSameDay(d, new Date());
                return (
                  <button key={d.toISOString()} onClick={() => setSelected(d)}
                    className={`min-h-[84px] bg-white p-1.5 text-left align-top transition hover:bg-gold-50 ${!isSameMonth(d, month) ? 'text-slate-300' : ''} ${isSameDay(d, selected) ? 'ring-2 ring-inset ring-gold-400' : ''}`}>
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${today ? 'bg-navy-900 font-bold text-gold-200' : ''}`}>{format(d, 'd')}</span>
                    <div className="mt-1 flex flex-wrap gap-0.5">
                      {items.slice(0, 4).map((p) => <PlatformBadge key={p.id} id={p.platform} />)}
                      {items.length > 4 && <span className="text-[10px] text-slate-500">+{items.length - 4}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-6">
            <div className="card p-4">
              <h3 className="mb-3 font-semibold">{format(selected, 'EEEE d MMMM')}</h3>
              {on(selected).length ? (
                <ul className="space-y-3">
                  {on(selected).map((p) => (
                    <li key={p.id} className="rounded-lg border p-3 text-sm">
                      <div className="flex items-center gap-2"><PlatformBadge id={p.platform} /><Link to={`/campaigns/${p.campaign_id}`} className="flex-1 truncate font-medium hover:underline">{p.campaigns?.title}</Link>{p.campaigns?.is_demo && <DemoBadge />}</div>
                      <div className="mt-2 flex items-center justify-between"><span className="text-xs text-slate-500">{format(when(p)!, 'HH:mm')}</span><StatusBadge status={p.status} /></div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-500">Nothing on this day.</p>}
            </div>
            {unscheduled.length > 0 && (
              <div className="card p-4">
                <h3 className="mb-3 font-semibold">Manual / unscheduled</h3>
                <ul className="space-y-2 text-sm">
                  {unscheduled.map((p) => (
                    <li key={p.id} className="flex items-center gap-2"><PlatformBadge id={p.platform} /><Link to={`/campaigns/${p.campaign_id}`} className="flex-1 truncate hover:underline">{p.campaigns?.title}</Link><StatusBadge status={p.status} /></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
