import { useState } from 'react';
import { Save, Loader2, ShieldCheck } from 'lucide-react';
import AudiencePicker from '../components/AudiencePicker';
import { Card, Empty, Notice, PageHeader, PlatformBadge } from '../components/ui';
import { db, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import { AUDIENCES } from '../lib/constants';
import type { Campaign } from '../lib/types';

/** How each audience maps onto the platforms' own, privacy-respecting targeting tools. */
const PLATFORM_MAPPING: Record<string, { fb: string; li: string; yt: string }> = {
  luxury_buyers: { fb: 'Interests: luxury goods, real estate investing; household income where available', li: 'Seniority: Director+, Owner; industries: finance, oil & gas', yt: 'Affinity: luxury shoppers; in-market: residential properties' },
  apartment_buyers: { fb: 'Interests: apartments, real estate; age 25–45', li: 'Job seniority: mid-senior', yt: 'In-market: residential properties (for sale)' },
  first_time: { fb: 'Life events: newly engaged, new job; age 25–40', li: 'Years of experience 3–10', yt: 'Life events: moving soon' },
  investors: { fb: 'Interests: real estate investing, stock market, entrepreneurship', li: 'Skills/groups: real estate investment', yt: 'Custom segment: property investment searches' },
  diaspora: { fb: 'Location: UK, US, Canada, Germany, Netherlands; expats (Ghana) behaviour where offered', li: 'Location abroad + interest in Ghana', yt: 'Location abroad + custom segment: Ghana property' },
  intl_investors: { fb: 'Location: international; interests: emerging markets, real estate', li: 'Industries: investment management, banking', yt: 'In-market: real estate services' },
  developments: { fb: 'Interests: property development, architecture, construction', li: 'Industries: construction, architecture', yt: 'Affinity: home décor & design' },
  renters: { fb: 'Interests: apartments for rent; age 22–40', li: 'Recently relocated', yt: 'In-market: residential properties (for rent)' },
};

export default function AudienceTargeting() {
  const campaigns = useAsync(async () => must(await db.from('campaigns').select('*, properties(*)').order('created_at', { ascending: false })) as Campaign[]);
  const [id, setId] = useState('');
  const [state, setState] = useState<{ objective: string; audiences: string[]; target_locations: string[] }>({ objective: 'leads', audiences: [], target_locations: ['Greater Accra'] });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const c = campaigns.data?.find((x) => x.id === id);

  const pick = (cid: string) => {
    setId(cid); setMsg(null);
    const x = campaigns.data?.find((y) => y.id === cid);
    if (x) setState({ objective: x.objective ?? 'leads', audiences: x.audiences, target_locations: x.target_locations });
  };
  const save = async () => {
    setSaving(true);
    try { must(await db.from('campaigns').update({ ...state, updated_at: new Date().toISOString() }).eq('id', id)); setMsg('Targeting saved.'); campaigns.reload(); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Save failed'); } finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader title="Audience Targeting" subtitle="Choose the right buyers for each property campaign in Ghana and abroad." />
      <Card className="mb-6">
        <label className="label">Campaign</label>
        <select className="input max-w-md" value={id} onChange={(e) => pick(e.target.value)}>
          <option value="">Select a campaign…</option>
          {campaigns.data?.map((x) => <option key={x.id} value={x.id}>{x.title}{x.is_demo ? ' (demo)' : ''}</option>)}
        </select>
      </Card>
      {!c ? <Empty title="Pick a campaign to set its audience">Or set audiences while creating a campaign in Upload & Publish.</Empty> : (
        <div className="grid gap-6 xl:grid-cols-5">
          <Card className="xl:col-span-3" title={c.title}>
            <AudiencePicker
              objective={state.objective} audiences={state.audiences} locations={state.target_locations}
              propertyType={c.properties?.property_type ?? undefined}
              priceGhs={c.properties?.currency === 'GHS' ? c.properties?.price ?? null : null}
              onChange={(p) => setState((s) => ({ ...s, ...p }))}
            />
            <div className="mt-6 flex items-center gap-3">
              <button className="btn-gold" onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save targeting</button>
              {msg && <span className="text-sm text-emerald-700">{msg}</span>}
            </div>
          </Card>
          <Card className="xl:col-span-2" title="Prepared platform targeting (for your review)">
            {state.audiences.length === 0 ? <p className="text-sm text-slate-500">Select audiences to see how they map to each platform's ad tools.</p> : (
              <div className="space-y-4">
                {state.audiences.map((a) => (
                  <div key={a} className="rounded-xl border border-slate-200 p-3 text-xs">
                    <p className="mb-2 text-sm font-semibold text-navy-900">{AUDIENCES.find((x) => x.id === a)?.name}</p>
                    <p className="flex gap-2"><PlatformBadge id="facebook" /> <span>{PLATFORM_MAPPING[a]?.fb}</span></p>
                    <p className="mt-1 flex gap-2"><PlatformBadge id="linkedin" /> <span>{PLATFORM_MAPPING[a]?.li}</span></p>
                    <p className="mt-1 flex gap-2"><PlatformBadge id="youtube" /> <span>{PLATFORM_MAPPING[a]?.yt}</span></p>
                  </div>
                ))}
                <p className="text-xs text-slate-500">Locations: {state.target_locations.join(', ') || 'none'}.</p>
                <Notice kind="info">
                  <span className="flex items-center gap-1 font-semibold"><ShieldCheck className="h-4 w-4" /> Privacy first</span>
                  These are starting points for each platform's own targeting tools, and option names vary by platform and country. Nothing is sent or spent until paid promotion is connected and you approve it.
                </Notice>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
