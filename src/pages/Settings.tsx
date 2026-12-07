import { useEffect, useState } from 'react';
import { FlaskConical, Loader2, Trash2 } from 'lucide-react';
import { Card, Notice, PageHeader, Toggle } from '../components/ui';
import { db, logActivity, must } from '../lib/neon';
import { useAuth } from '../auth/AuthProvider';

type Auto = {
  best_time_suggestions: boolean; platform_suggestions: boolean; auto_caption_drafts: boolean;
  audience_suggestions: boolean; performance_monitoring: boolean; weekly_reports: boolean;
};
const DEFAULT_AUTO: Auto = { best_time_suggestions: true, platform_suggestions: true, auto_caption_drafts: true, audience_suggestions: true, performance_monitoring: false, weekly_reports: false };

export default function Settings() {
  const { user } = useAuth();
  const [profile, setProfile] = useState({ full_name: '', company: '', phone: '', whatsapp: '' });
  const [auto, setAuto] = useState<Auto>(DEFAULT_AUTO);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const p = (await db.from('profiles').select('*').maybeSingle()).data as typeof profile | null;
      if (p) setProfile({ full_name: p.full_name ?? '', company: p.company ?? '', phone: p.phone ?? '', whatsapp: p.whatsapp ?? '' });
      else setProfile((x) => ({ ...x, full_name: user?.name ?? '' }));
      const a = (await db.from('automation_settings').select('*').maybeSingle()).data as Auto | null;
      if (a) setAuto(a);
    })();
  }, [user]);

  const saveProfile = async () => {
    setBusy('profile');
    try { must(await db.from('profiles').upsert({ user_id: user!.id, ...profile })); setMsg('Profile saved.'); } catch (e) { setMsg(e instanceof Error ? e.message : 'Save failed'); } finally { setBusy(null); }
  };
  const setAutoKey = async (k: keyof Auto, v: boolean) => {
    const next = { ...auto, [k]: v };
    setAuto(next);
    await db.from('automation_settings').upsert({ user_id: user!.id, ...next, updated_at: new Date().toISOString() });
  };

  const loadDemo = async () => {
    setBusy('demo');
    try {
      const prop = must(await db.from('properties').insert({ name: '[Demo] Palm Crest Villa', location: 'East Legon, Accra', property_type: 'Luxury villa', price: 4500000, currency: 'GHS', bedrooms: 5, features: ['Swimming pool', '24/7 security', 'Boys’ quarters'] }).select('id').single()) as { id: string };
      const camp = must(await db.from('campaigns').insert({ title: '[Demo] Palm Crest launch', objective: 'leads', status: 'draft', platforms: ['facebook', 'instagram', 'whatsapp'], audiences: ['luxury_buyers', 'diaspora'], target_locations: ['Greater Accra', 'United Kingdom'], property_id: prop.id, is_demo: true }).select('id').single()) as { id: string };
      const names = ['Ama Mensah', 'Kwame Boateng', 'Efua Owusu', 'Yaw Asante', 'Akosua Darko', 'Kofi Adjei', 'Abena Ofori', 'Kojo Ansah', 'Esi Appiah', 'Nana Agyeman', 'Adwoa Sarpong', 'Kwesi Tetteh'];
      const sources = ['whatsapp', 'website', 'facebook', 'instagram', 'whatsapp', 'website', 'whatsapp', 'facebook', 'referral', 'instagram', 'whatsapp', 'website'];
      const statuses = ['new', 'contacted', 'interested', 'viewing_scheduled', 'new', 'converted', 'contacted', 'not_interested', 'interested', 'new', 'contacted', 'viewing_scheduled'];
      must(await db.from('leads').insert(names.map((n, i) => ({
        name: `[Demo] ${n}`, email: `demo${i + 1}@example.com`, phone: null, message: 'Demo enquiry: interested in a viewing.',
        source: sources[i], status: statuses[i], campaign_id: camp.id, property_id: prop.id, consent: true, is_demo: true,
        received_at: new Date(Date.now() - (i * 2.3 + 1) * 86400e3).toISOString(),
      }))));
      await logActivity('demo', 'Loaded demo data (clearly labelled)');
      setMsg('Demo data loaded. Everything demo is labelled [Demo] and with a DEMO badge.');
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not load demo data'); } finally { setBusy(null); }
  };
  const removeDemo = async () => {
    setBusy('rmdemo');
    try {
      must(await db.from('leads').delete().eq('is_demo', true));
      must(await db.from('campaigns').delete().eq('is_demo', true));
      must(await db.from('properties').delete().like('name', '[Demo]%'));
      setMsg('Demo data removed.');
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not remove demo data'); } finally { setBusy(null); }
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle="Profile, automation and data." />
      {msg && <div className="mb-4"><Notice kind="success">{msg}</Notice></div>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Profile">
          <div className="space-y-3">
            <div><label className="label">Email</label><input className="input" value={user?.email ?? ''} disabled /></div>
            <div><label className="label">Full name</label><input className="input" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} /></div>
            <div><label className="label">Company / agency</label><input className="input" value={profile.company} onChange={(e) => setProfile({ ...profile, company: e.target.value })} /></div>
            <div><label className="label">Business phone</label><input className="input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></div>
            <div><label className="label">WhatsApp number (shown on your listing pages)</label><input className="input" inputMode="tel" placeholder="e.g. +233 24 123 4567" value={profile.whatsapp} onChange={(e) => setProfile({ ...profile, whatsapp: e.target.value })} /><p className="mt-1 text-xs text-slate-500">Buyers tap "Chat on WhatsApp" on your listing page to message this number. Include the country code.</p></div>
            <button className="btn-gold" onClick={saveProfile} disabled={busy === 'profile'}>{busy === 'profile' && <Loader2 className="h-4 w-4 animate-spin" />} Save profile</button>
          </div>
        </Card>
        <Card title="Automation">
          <p className="mb-2 text-sm text-slate-500">Choose what the assistant does for you. Publishing new content, spending ad budget, changing paid campaigns and sending direct marketing messages always need your approval.</p>
          <div className="divide-y">
            <Toggle checked={auto.best_time_suggestions} onChange={(v) => setAutoKey('best_time_suggestions', v)} label="Best time to publish suggestions" hint="Uses account insights when connected" />
            <Toggle checked={auto.platform_suggestions} onChange={(v) => setAutoKey('platform_suggestions', v)} label="Platform suggestions for each upload" />
            <Toggle checked={auto.auto_caption_drafts} onChange={(v) => setAutoKey('auto_caption_drafts', v)} label="Platform-specific caption drafts" hint="Drafts only. You approve before anything is posted" />
            <Toggle checked={auto.audience_suggestions} onChange={(v) => setAutoKey('audience_suggestions', v)} label="Audience segment recommendations" />
            <Toggle checked={auto.performance_monitoring} onChange={(v) => setAutoKey('performance_monitoring', v)} label="Monitor performance & flag underperforming campaigns" hint="Needs connected platform insights (Phase 3)" />
            <Toggle checked={auto.weekly_reports} onChange={(v) => setAutoKey('weekly_reports', v)} label="Weekly marketing report" hint="Download any time from Analytics" />
          </div>
        </Card>
        <Card title={<span className="flex items-center gap-2"><FlaskConical className="h-4 w-4 text-fuchsia-600" /> Demo data</span>}>
          <p className="text-sm text-slate-600">Load a sample campaign and leads to explore the dashboard. Demo items are clearly labelled, are never published and can be removed at any time.</p>
          <div className="mt-4 flex gap-2">
            <button className="btn-ghost" onClick={loadDemo} disabled={!!busy}>{busy === 'demo' && <Loader2 className="h-4 w-4 animate-spin" />} Load demo data</button>
            <button className="btn-danger" onClick={removeDemo} disabled={!!busy}>{busy === 'rmdemo' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Remove demo data</button>
          </div>
        </Card>
        <Card title="Security & privacy">
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>Every record is protected by row-level security: only your account can read or change it.</li>
            <li>Uploaded files are stored in a private bucket and shown through short-lived signed links.</li>
            <li>Social media access tokens and API keys live on the server only.</li>
            <li>Lead data is handled under Ghana's Data Protection Act, 2012 (Act 843). Delete leads on request from Leads & Enquiries.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
