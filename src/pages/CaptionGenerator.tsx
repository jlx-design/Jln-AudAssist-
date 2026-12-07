import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Loader2 } from 'lucide-react';
import CaptionWorkbench from '../components/CaptionWorkbench';
import { Card, Notice, PageHeader } from '../components/ui';
import { db, must } from '../lib/neon';
import { useAsync } from '../lib/hooks';
import { emptyProperty, propertyFacts, propertyToForm, type CaptionDraft, type PropertyForm } from '../lib/campaignStore';
import type { Campaign, Caption } from '../lib/types';
import { PROPERTY_TYPES } from '../lib/constants';

export default function CaptionGenerator() {
  const campaigns = useAsync(async () => must(await db.from('campaigns').select('*, properties(*)').eq('is_demo', false).order('created_at', { ascending: false })) as Campaign[]);
  const [campaignId, setCampaignId] = useState('');
  const [prop, setProp] = useState<PropertyForm>(emptyProperty());
  const [objective, setObjective] = useState('leads');
  const [audiences, setAudiences] = useState<string[]>([]);
  const [captions, setCaptions] = useState<CaptionDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const pick = async (id: string) => {
    setCampaignId(id); setMsg(null);
    const c = campaigns.data?.find((x) => x.id === id);
    if (!c) { setProp(emptyProperty()); setCaptions([]); return; }
    setProp(c.properties ? propertyToForm(c.properties) : emptyProperty());
    setObjective(c.objective ?? 'leads'); setAudiences(c.audiences);
    const caps = must(await db.from('captions').select('*').eq('campaign_id', id)) as Caption[];
    setCaptions(caps.map((x) => ({ id: x.id, platform: x.platform, style: x.style, content: x.content, hashtags: x.hashtags, approved: x.approved, source: x.source })));
  };

  const save = async () => {
    if (!campaignId) return;
    setSaving(true); setMsg(null);
    try {
      must(await db.from('captions').delete().eq('campaign_id', campaignId));
      if (captions.length) must(await db.from('captions').insert(captions.map((c) => ({ campaign_id: campaignId, platform: c.platform, style: c.style, content: c.content, hashtags: c.hashtags, approved: c.approved, source: c.source }))));
      setMsg('Captions saved to the campaign.');
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Save failed'); } finally { setSaving(false); }
  };

  const set = (p: Partial<PropertyForm>) => setProp((x) => ({ ...x, ...p }));

  return (
    <div>
      <PageHeader title="AI Caption Generator" subtitle="Platform-specific captions, descriptions, calls to action and hashtags from your property facts." />
      <Card className="mb-6" title="Property facts">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="md:col-span-3">
            <label className="label">Load from a campaign</label>
            <select className="input max-w-md" value={campaignId} onChange={(e) => pick(e.target.value)}>
              <option value="">Quick caption (not saved)</option>
              {campaigns.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div><label className="label">Property name</label><input className="input" value={prop.name} onChange={(e) => set({ name: e.target.value })} /></div>
          <div><label className="label">Location</label><input className="input" value={prop.location} onChange={(e) => set({ location: e.target.value })} /></div>
          <div><label className="label">Type</label><select className="input" value={prop.property_type} onChange={(e) => set({ property_type: e.target.value })}><option value="">Select…</option>{PROPERTY_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div><label className="label">Asking price ({prop.currency})</label><input className="input" type="number" value={prop.price} onChange={(e) => set({ price: e.target.value })} /></div>
          <div><label className="label">Bedrooms</label><input className="input" type="number" value={prop.bedrooms} onChange={(e) => set({ bedrooms: e.target.value })} /></div>
          <div><label className="label">Enquiry link / contact</label><input className="input" value={prop.enquiry_link || prop.contact_info} onChange={(e) => set(e.target.value.startsWith('http') ? { enquiry_link: e.target.value } : { contact_info: e.target.value })} /></div>
          <div className="md:col-span-3"><label className="label">Features</label><input className="input" value={prop.features} onChange={(e) => set({ features: e.target.value })} placeholder="Comma separated" /></div>
        </div>
      </Card>
      <CaptionWorkbench
        captions={captions}
        onChange={setCaptions}
        platforms={[]}
        missingFacts={!prop.name ? 'Enter at least the property name.' : null}
        request={{ property: propertyFacts(prop), objective, audiences, locations: [], assetKinds: [] }}
      />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {campaignId ? (
          <button className="btn-gold" onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save to campaign</button>
        ) : (
          <p className="text-sm text-slate-500">Quick captions aren't saved. Copy them, or <Link to="/publish" className="font-semibold text-gold-700">start a campaign</Link> to keep them.</p>
        )}
        {msg && <Notice kind="success">{msg}</Notice>}
      </div>
    </div>
  );
}
