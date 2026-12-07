import { useMemo, useState, type ReactNode } from 'react';
import {
  Area, AreaChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Minus, Sparkles } from 'lucide-react';
import { format, startOfDay, subDays } from 'date-fns';

export const SERIES = ['#E3A015', '#1646B5', '#4C82F0', '#10B981', '#8B5CF6', '#F97316', '#94A3B8'];

/** Count dated items per day over the last `days` days (oldest first). */
export function dailyCounts(dates: (string | null | undefined)[], days: number, endOffset = 0) {
  const end = startOfDay(subDays(new Date(), endOffset));
  const buckets = Array.from({ length: days }, (_, i) => ({ date: subDays(end, days - 1 - i), value: 0 }));
  const idx = new Map(buckets.map((b, i) => [b.date.getTime(), i]));
  for (const d of dates) {
    if (!d) continue;
    const i = idx.get(startOfDay(new Date(d)).getTime());
    if (i != null) buckets[i].value++;
  }
  return buckets;
}

export function pctChange(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return ((cur - prev) / prev) * 100;
}

export function Trend({ change, label = 'vs previous 30 days' }: { change: number | null; label?: string }) {
  if (change == null) return <p className="mt-1 text-xs text-slate-400">New this period</p>;
  const up = change > 0, flat = change === 0;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <p className="mt-1 flex min-w-0 items-center gap-1 text-[11px] text-slate-500 sm:text-xs">
      <span className={`inline-flex items-center gap-0.5 font-semibold ${flat ? 'text-slate-500' : up ? 'text-emerald-600' : 'text-red-600'}`}>
        <Icon className="h-3.5 w-3.5" />{Math.abs(change).toFixed(1)}%
      </span>
      <span className="truncate">{label}</span>
    </p>
  );
}

export function KpiCard({ label, value, icon, tint, spark, change, color = SERIES[0], demo }: {
  label: string; value: ReactNode; icon: ReactNode; tint: string; spark?: number[]; change?: number | null; color?: string; demo?: boolean;
}) {
  const data = (spark ?? []).map((v, i) => ({ i, v }));
  const id = `g-${label.replace(/\W/g, '')}`;
  return (
    <div className="card min-w-0 p-4">
      <div className="flex items-center gap-2">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tint}`}>{icon}</span>
        <p className="min-w-0 text-[13px] font-medium leading-tight text-slate-600 sm:text-sm">{label}</p>
        {demo && <span className="ml-auto rounded bg-fuchsia-100 px-1.5 text-[9px] font-bold uppercase text-fuchsia-700">incl. demo</span>}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <p className="font-display text-[28px] font-extrabold tracking-tight text-navy-900">{value}</p>
        {data.length > 1 && (
          <div className="h-10 w-14 shrink-0 sm:w-20">
            <ResponsiveContainer>
              <AreaChart data={data} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
                <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.35} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
                <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
      {change !== undefined && <Trend change={change} label="vs prev. 30 days" />}
    </div>
  );
}

export interface SeriesDef { key: string; label: string; dates: (string | null | undefined)[]; color: string }

/** Line chart over time with a dashed previous-period comparison and automatic spike highlight. */
export function TimeSeriesCard({ title, series }: { title: string; series: SeriesDef[] }) {
  const [days, setDays] = useState(30);
  const [active, setActive] = useState(series[0].key);
  const s = series.find((x) => x.key === active) ?? series[0];
  const { rows, spike, total } = useMemo(() => {
    const cur = dailyCounts(s.dates, days);
    const prev = dailyCounts(s.dates, days, days);
    const rows = cur.map((b, i) => ({ label: format(b.date, 'd MMM'), value: b.value, previous: prev[i].value }));
    const spike = detectSpike(rows.map((r) => r.value), rows.map((r) => r.label));
    return { rows, spike, total: cur.reduce((a, b) => a + b.value, 0) };
  }, [s, days]);

  return (
    <div className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-navy-900">{title}</h2>
          <div className="mt-1 flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded" style={{ background: s.color }} /> {s.label}</span>
            <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-slate-400" /> Previous {days} days</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-lg border border-slate-200 p-0.5">
            {series.map((x) => (
              <button key={x.key} onClick={() => setActive(x.key)} className={`rounded-md px-2.5 py-1 text-xs font-semibold ${active === x.key ? 'bg-navy-900 text-gold-200' : 'text-slate-600'}`}>{x.label}</button>
            ))}
          </div>
          <select className="input w-auto py-1 text-xs" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
          </select>
        </div>
      </div>
      {total === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">No {s.label.toLowerCase()} recorded in this period yet.</div>
      ) : (
        <div className="relative h-64">
          <ResponsiveContainer>
            <LineChart data={rows} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
              {spike && <ReferenceArea x1={spike.label} x2={spike.label} fill={s.color} fillOpacity={0.12} />}
              <Line type="monotone" dataKey="previous" name={`Previous ${days} days`} stroke="#94A3B8" strokeDasharray="5 5" dot={false} strokeWidth={1.5} isAnimationActive={false} />
              <Line type="monotone" dataKey="value" name={s.label} stroke={s.color} strokeWidth={2.5} dot={{ r: 2.5, fill: s.color }} activeDot={{ r: 5 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
          {spike && (
            <div className="absolute right-3 top-2 hidden w-56 rounded-xl border border-gold-300 bg-white/95 p-3 text-xs shadow-lg md:block">
              <p className="flex items-center gap-1.5 font-semibold text-navy-900"><span className="h-2 w-2 rounded-full bg-gold-500" /> Spike detected</p>
              <p className="mt-1 text-slate-500">{spike.label}</p>
              <p className="mt-1 text-slate-700">{spike.value} {s.label.toLowerCase()}, about {spike.ratio.toFixed(1)}× the daily average for this period.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface SpikeInfo { label: string; value: number; ratio: number; metric?: string }

function detectSpike(values: number[], labels: string[]): SpikeInfo | null {
  const nonZero = values.filter((v) => v > 0).length;
  if (nonZero < 3) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
  let best = -1;
  values.forEach((v, i) => { if (v >= 3 && v > mean + 2 * sd && (best < 0 || v > values[best])) best = i; });
  return best < 0 ? null : { label: labels[best], value: values[best], ratio: values[best] / (mean || 1) };
}

export function HBarCard({ title, rows, action, empty }: { title: string; rows: { label: string; value: number }[]; action?: ReactNode; empty: string }) {
  const total = rows.reduce((a, b) => a + b.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-base font-semibold text-navy-900">{title}</h2>{action}</div>
      {total === 0 ? <p className="py-10 text-center text-sm text-slate-500">{empty}</p> : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-3 text-sm">
              <span className="truncate text-slate-600" title={r.label}>{r.label}</span>
              <div className="h-5 overflow-hidden rounded bg-slate-100"><div className="h-full rounded bg-gradient-to-r from-gold-300 to-gold-500" style={{ width: `${(r.value / max) * 100}%` }} /></div>
              <span className="text-right font-semibold text-navy-900">{((r.value / total) * 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DonutCard({ title, rows, centerLabel, empty }: { title: string; rows: { label: string; value: number }[]; centerLabel: string; empty: string }) {
  const total = rows.reduce((a, b) => a + b.value, 0);
  return (
    <div className="card p-5">
      <h2 className="mb-4 text-base font-semibold text-navy-900">{title}</h2>
      {total === 0 ? <p className="py-10 text-center text-sm text-slate-500">{empty}</p> : (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="relative h-44 w-44 shrink-0">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={rows} dataKey="value" nameKey="label" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                  {rows.map((_, i) => <Cell key={i} fill={SERIES[i % SERIES.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] text-slate-500">{centerLabel}</span>
              <span className="font-display text-2xl font-bold text-navy-900">{total}</span>
            </div>
          </div>
          <ul className="w-full space-y-2 text-sm">
            {rows.map((r, i) => (
              <li key={r.label} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SERIES[i % SERIES.length] }} />
                <span className="flex-1 truncate text-slate-600">{r.label}</span>
                <span className="font-semibold text-navy-900">{((r.value / total) * 100).toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function InsightCard({ headline, body, factors, badge, footer }: {
  headline: string; body: string; factors: { label: string; value: string; pct: number; icon: ReactNode }[]; badge?: string; footer?: ReactNode;
}) {
  return (
    <div className="card flex h-full flex-col bg-gradient-to-br from-white to-gold-50/60 p-5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold text-navy-900"><Sparkles className="h-4 w-4 text-gold-500" /> Insight</p>
        {badge && <span className="rounded-md bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-gold-700">{badge}</span>}
      </div>
      <p className="mt-3 font-display text-lg font-bold leading-snug text-navy-900">{headline}</p>
      <p className="mt-2 text-sm text-slate-600">{body}</p>
      {factors.length > 0 && (
        <>
          <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Top contributing factors</p>
          <ul className="mt-2 space-y-3">
            {factors.map((f) => (
              <li key={f.label} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-navy-700">{f.icon}</span>
                <div className="flex-1">
                  <div className="flex justify-between text-xs"><span className="text-slate-700">{f.label}</span><b className="text-emerald-600">{f.value}</b></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-200"><div className="h-full rounded bg-gold-500" style={{ width: `${Math.min(100, f.pct)}%` }} /></div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-auto pt-5">{footer}</div>
    </div>
  );
}
