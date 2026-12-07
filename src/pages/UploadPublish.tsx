import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  UploadCloud, Building2, Sparkles, Share2, Target, Eye, CalendarClock, Send, Check, ChevronLeft, ChevronRight,
  Loader2, Save, ExternalLink,
} from 'lucide-react';
import { Dropzone, AssetGrid } from '../components/Assets';
import CaptionWorkbench from '../components/CaptionWorkbench';
import AudiencePicker from '../components/AudiencePicker';
import PostPreview from '../components/PostPreview';
import { Card, Chip, Notice, PageHeader, PlatformBadge, Spinner } from '../components/ui';
import { PLATFORMS, PROPERTY_TYPES, platformById } from '../lib/constants';
import {
  captionFor, emptyDraft, loadCampaign, propertyFacts, propertyToForm, saveCampaign, toLocalInput,
  type CampaignDraft, type LocalFile, type PostPlan, type PropertyForm,
} from '../lib/campaignStore';
import { api, db, logActivity, must } from '../lib/neon';
import { useAsync, useSocialAccounts } from '../lib/hooks';
import type { Property } from '../lib/types';
import { ensureListing } from '../lib/listing';

const STEPS = [
  { t: 'Upload', icon: UploadCloud },
  { t: 'Property', icon: Building2 },
  { t: 'Captions', icon: Sparkles },
  { t: 'Platforms', icon: Share2 },
  { t: 'Audience', icon: Target },
  { t: 'Preview', icon: Eye },
  { t: 'Schedule', icon: CalendarClock },
  { t: 'Approve', icon: Send },
];

export default function UploadPublish() {
  const { campaignId } = useParams();
  const nav = useNavigate();
  const [d, setD] = useState<CampaignDraft>(emptyDraft());
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(!!campaignId);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [result, setResult] = useState<{ platform: string; status: string; error?: string | null; url?: string | null }[] | null>(null);
  const accounts = useSocialAccounts();
  const props = useAsync(async () => must(await db.from('properties').select('*').order('created_at', { ascending: false })) as Property[]);

  useEffect(() => {
    if (!campaignId) return;
    loadCampaign(campaignId).then(setD).catch((e) => setMsg({ kind: 'error', text: e.message })).finally(() => setLoading(false));
  }, [campaignId]);

  const patch = (p: Partial<CampaignDraft>) => setD((x) => ({ ...x, ...p }));
  const patchProp = (p: Partial<PropertyForm>) => setD((x) => ({ ...x, property: { ...x.property, ...p } }));
  const patchFile = (localId: string, p: Partial<LocalFile>) => setD((x) => ({ ...x, files: x.files.map((f) => (f.localId === localId ? { ...f, ...p } : f)) }));

  const connected = useMemo(() => new Set<string>((accounts.data ?? []).filter((a) => a.status === 'connected').map((a) => a.platform)), [accounts.data]);
  const accountName = (pl: string) => accounts.data?.find((a) => a.platform === pl && a.status === 'connected')?.account_name ?? 'Your account';

  // Keep schedule plans in sync with selected platforms
  useEffect(() => {
    setD((x) => {
      const plans: PostPlan[] = x.platforms.map((pl) => x.plans.find((p) => p.platform === pl) ?? {
        platform: pl, mode: connected.has(pl) ? 'now' : 'manual', scheduled_at: toLocalInput(new Date(Date.now() + 24 * 3600e3)),
      });
      return { ...x, plans };
    });
  }, [d.platforms, connected]);

  const facts = propertyFacts(d.property);
  const missing = !d.property.name ? 'Add at least the property name on the Property step so the AI has facts to work from.' : null;

  const save = async (quiet = false) => {
    setSaving(true); setMsg(null);
    try {
      const saved = await saveCampaign(d, patchFile);
      setD(saved);
      const failed = saved.files.filter((f) => f.error).length;
      if (!quiet) setMsg(failed ? { kind: 'error', text: `Saved, but ${failed} file(s) failed to upload. Remove or retry them.` } : { kind: 'success', text: 'Draft saved.' });
      if (!campaignId && saved.id) nav(`/publish/${saved.id}`, { replace: true });
      return saved;
    } catch (e) {
      setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'Save failed' });
      return null;
    } finally { setSaving(false); }
  };

  const approveAndPublish = async () => {
    const missingCaps = d.platforms.filter((pl) => !captionFor(d.captions, pl));
    if (!d.platforms.length) return setMsg({ kind: 'error', text: 'Choose at least one platform.' });
    if (missingCaps.length) return setMsg({ kind: 'error', text: `Approve a caption for: ${missingCaps.map((p) => platformById(p)?.name).join(', ')}.` });
    const bad = d.plans.find((p) => p.mode === 'schedule' && (!p.scheduled_at || new Date(p.scheduled_at) <= new Date()));
    if (bad) return setMsg({ kind: 'error', text: `Pick a future date and time for ${platformById(bad.platform)?.name}.` });

    const saved = await save(true);
    if (!saved?.id) return;
    setSaving(true);
    try {
      await ensureListing(saved.id, saved.title || saved.property.name);
      // Replace any not-yet-published posts for this campaign with the approved plan
      must(await db.from('scheduled_posts').delete().eq('campaign_id', saved.id).in('status', ['draft', 'scheduled', 'manual_required']));
      const assetIds = saved.files.filter((f) => f.asset).map((f) => f.asset!.id);
      const rows = saved.plans.map((p) => {
        const cap = captionFor(saved.captions, p.platform)!;
        const acct = accounts.data?.find((a) => a.platform === p.platform && a.status === 'connected');
        const tags = cap.hashtags.length ? '\n\n' + cap.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ') : '';
        return {
          campaign_id: saved.id, platform: p.platform, social_account_id: acct?.id ?? null, content: cap.content + tags, asset_ids: assetIds,
          scheduled_at: p.mode === 'schedule' ? new Date(p.scheduled_at).toISOString() : p.mode === 'now' ? new Date().toISOString() : null,
          status: p.mode === 'manual' ? 'manual_required' : 'scheduled',
          last_error: p.mode === 'manual' ? 'Ready to share. Tap Share, post it, then tap "I\'ve posted it".' : null,
        };
      });
      const posts = must(await db.from('scheduled_posts').insert(rows).select('id, platform, status')) as { id: string; platform: string; status: string }[];
      const nowIds = posts.filter((_p, i) => saved.plans[i].mode === 'now').map((p) => p.id);
      const anyScheduled = saved.plans.some((p) => p.mode === 'schedule');
      must(await db.from('campaigns').update({ status: anyScheduled ? 'scheduled' : 'draft', updated_at: new Date().toISOString() }).eq('id', saved.id));
      await logActivity('approve', `Approved “${saved.title}” for ${saved.platforms.map((p) => platformById(p)?.name).join(', ')}`, saved.id);

      let results = posts.map((p) => ({ platform: p.platform, status: p.status, error: null as string | null, url: null as string | null }));
      if (nowIds.length) {
        try {
          const r = await api<{ results: { id: string; platform: string; status: string; error?: string; url?: string }[] }>('/posts/publish', { ids: nowIds });
          results = results.map((x, i) => {
            const hit = r.results.find((y) => y.id === posts[i].id);
            return hit ? { platform: x.platform, status: hit.status, error: hit.error ?? null, url: hit.url ?? null } : x;
          });
        } catch (e) {
          setMsg({ kind: 'error', text: `Saved, but the publishing service could not be reached: ${e instanceof Error ? e.message : e}` });
        }
      }
      setResult(results);
      nav(`/campaigns/${saved.id}?approved=1`);
    } catch (e) {
      setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'Could not approve campaign' });
    } finally { setSaving(false); }
  };

  if (loading) return <Spinner label="Loading campaign…" />;

  const canNext = step === 0 ? true : step === 1 ? !!d.property.name.trim() : true;

  return (
    <div>
      <PageHeader
        title="Upload & Publish"
        subtitle="Upload your existing materials, generate captions, choose platforms and audience, then approve and publish."
        actions={<button className="btn-ghost" disabled={saving} onClick={() => save()}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save draft</button>}
      />

      {/* Stepper */}
      <ol className="mb-6 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const state = i === step ? 'cur' : i < step ? 'done' : 'todo';
          return (
            <li key={s.t}>
              <button onClick={() => setStep(i)} className={`flex w-full flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold transition ${
                state === 'cur' ? 'bg-navy-900 text-gold-200 shadow' : state === 'done' ? 'bg-gold-50 text-gold-700' : 'bg-white text-slate-400 ring-1 ring-slate-200'}`}>
                <span className="flex items-center gap-1">{state === 'done' ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}</span>
                <span>{i + 1}. {s.t}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}

      <Card>
        {step === 0 && (
          <div>
            <div className="mb-4">
              <label className="label" htmlFor="title">Campaign name</label>
              <input id="title" className="input max-w-lg" placeholder="e.g. East Legon Villa – December launch" value={d.title} onChange={(e) => patch({ title: e.target.value })} />
            </div>
            <Dropzone onFiles={(fs) => patch({ files: [...d.files, ...fs] })} />
            <AssetGrid
              files={d.files}
              onChange={patchFile}
              onRemove={async (f) => {
                if (f.asset) await db.from('assets').delete().eq('id', f.asset.id);
                patch({ files: d.files.filter((x) => x.localId !== f.localId) });
              }}
            />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            {(props.data?.length ?? 0) > 0 && (
              <div>
                <label className="label" htmlFor="existing">Use a saved property</label>
                <select id="existing" className="input max-w-md" value={d.property.id ?? ''} onChange={(e) => {
                  const p = props.data?.find((x) => x.id === e.target.value);
                  patch({ property: p ? propertyToForm(p) : { ...d.property, id: undefined } });
                }}>
                  <option value="">New property…</option>
                  {props.data!.map((p) => <option key={p.id} value={p.id}>{p.name}{p.location ? ` · ${p.location}` : ''}</option>)}
                </select>
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Property name *"><input className="input" value={d.property.name} onChange={(e) => patchProp({ name: e.target.value })} placeholder="e.g. The Palms Residence" /></Field>
              <Field label="Location"><input className="input" value={d.property.location} onChange={(e) => patchProp({ location: e.target.value })} placeholder="e.g. East Legon, Accra" /></Field>
              <Field label="Property type">
                <select className="input" value={d.property.property_type} onChange={(e) => patchProp({ property_type: e.target.value })}>
                  <option value="">Select…</option>{PROPERTY_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Currency">
                  <select className="input" value={d.property.currency} onChange={(e) => patchProp({ currency: e.target.value })}>
                    {['GHS', 'USD', 'GBP', 'EUR'].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <div className="col-span-2"><Field label="Asking price"><input className="input" type="number" min="0" value={d.property.price} onChange={(e) => patchProp({ price: e.target.value })} placeholder="Leave empty to omit" /></Field></div>
              </div>
              <Field label="Bedrooms"><input className="input" type="number" min="0" value={d.property.bedrooms} onChange={(e) => patchProp({ bedrooms: e.target.value })} /></Field>
              <Field label="Contact information"><input className="input" value={d.property.contact_info} onChange={(e) => patchProp({ contact_info: e.target.value })} placeholder="e.g. +233 24 000 0000" /></Field>
              <Field label="Website or enquiry link"><input className="input" type="url" value={d.property.enquiry_link} onChange={(e) => patchProp({ enquiry_link: e.target.value })} placeholder="https://" /></Field>
              <div className="sm:col-span-2"><Field label="Description for your listing page (optional)"><textarea className="input min-h-[90px]" value={d.property.description} onChange={(e) => patchProp({ description: e.target.value })} placeholder="Describe the property in your own words. Shown on the shareable listing page." /></Field></div>
              <Field label="Features (comma or one per line)">
                <textarea className="input min-h-[90px]" value={d.property.features} onChange={(e) => patchProp({ features: e.target.value })} placeholder="Swimming pool, 24/7 security, Smart home, Boys' quarters" />
              </Field>
            </div>
            <Notice>Only what you enter here is used in captions. Leave a field empty and the AI will not mention it.</Notice>
          </div>
        )}

        {step === 2 && (
          <CaptionWorkbench
            captions={d.captions}
            onChange={(c) => patch({ captions: c })}
            platforms={d.platforms}
            missingFacts={missing}
            request={{ property: facts, objective: d.objective, audiences: d.audiences, locations: d.target_locations, assetKinds: [...new Set(d.files.map((f) => f.kind))] }}
          />
        )}

        {step === 3 && (
          <div>
            <p className="mb-4 text-sm text-slate-600">Choose where this campaign goes. Platforms that aren't connected yet can still be prepared and published manually.</p>
            <div className="grid gap-3 md:grid-cols-2">
              {PLATFORMS.map((p) => {
                const on = d.platforms.includes(p.id);
                const ok = connected.has(p.id);
                return (
                  <button key={p.id} type="button" onClick={() => patch({ platforms: on ? d.platforms.filter((x) => x !== p.id) : [...d.platforms, p.id] })}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${on ? 'border-gold-500 bg-gold-50 ring-1 ring-gold-400' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                    <PlatformBadge id={p.id} size="md" />
                    <div className="flex-1">
                      <p className="font-semibold text-navy-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.formats.join(' · ')}</p>
                      <p className={`mt-1 text-xs font-semibold ${ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {ok ? `Connected: ${accountName(p.id)}` : 'Not connected: manual publishing'}
                      </p>
                    </div>
                    <span className={`mt-1 flex h-5 w-5 items-center justify-center rounded border ${on ? 'border-gold-600 bg-gold-500 text-navy-900' : 'border-slate-300'}`}>{on && <Check className="h-3.5 w-3.5" />}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-sm"><Link to="/connections" className="font-semibold text-gold-700 hover:underline">Manage social media connections →</Link></p>
          </div>
        )}

        {step === 4 && (
          <AudiencePicker
            objective={d.objective}
            audiences={d.audiences}
            locations={d.target_locations}
            propertyType={d.property.property_type}
            priceGhs={d.property.currency === 'GHS' && d.property.price ? Number(d.property.price) : null}
            onChange={(p) => patch(p)}
          />
        )}

        {step === 5 && (
          d.platforms.length === 0 ? <Notice kind="warn">Choose at least one platform on step 4 to see previews.</Notice> : (
            <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
              {d.platforms.map((pl) => {
                const cap = captionFor(d.captions, pl);
                const media = d.files.filter((f) => pl === 'tiktok' || pl === 'youtube' ? f.kind === 'video' : f.kind !== 'document');
                return (
                  <div key={pl}>
                    <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><PlatformBadge id={pl} /> {platformById(pl)?.name}</p>
                    <PostPreview platform={pl} text={cap?.content ?? ''} hashtags={cap?.hashtags ?? []} media={media} accountName={accountName(pl)} link={d.property.enquiry_link} />
                    {!cap && <p className="mt-2 text-xs text-amber-700">Approve a {platformById(pl)?.name} caption on step 3.</p>}
                    {(pl === 'tiktok' || pl === 'youtube') && !media.length && <p className="mt-2 text-xs text-amber-700">{platformById(pl)?.name} needs a video.</p>}
                  </div>
                );
              })}
            </div>
          )
        )}

        {step === 6 && (
          d.plans.length === 0 ? <Notice kind="warn">Choose platforms first.</Notice> : (
            <div className="space-y-3">
              {d.plans.map((p) => {
                const ok = connected.has(p.platform);
                const setPlan = (x: Partial<PostPlan>) => patch({ plans: d.plans.map((y) => (y.platform === p.platform ? { ...y, ...x } : y)) });
                return (
                  <div key={p.platform} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 md:flex-row md:items-center">
                    <div className="flex items-center gap-2 md:w-56"><PlatformBadge id={p.platform} size="md" /><b className="text-sm">{platformById(p.platform)?.name}</b></div>
                    <div className="flex flex-wrap gap-2">
                      {ok ? (
                        <>
                          <Chip on={p.mode === 'now'} onClick={() => setPlan({ mode: 'now' })}>Auto-post now</Chip>
                          <Chip on={p.mode === 'schedule'} onClick={() => setPlan({ mode: 'schedule' })}>Auto-post later</Chip>
                          <Chip on={p.mode === 'manual'} onClick={() => setPlan({ mode: 'manual' })}>I'll share it myself</Chip>
                        </>
                      ) : (
                        <>
                          <Chip on={p.mode !== 'schedule'} onClick={() => setPlan({ mode: 'manual' })}>Share now</Chip>
                          <Chip on={p.mode === 'schedule'} onClick={() => setPlan({ mode: 'schedule' })}>Remind me later</Chip>
                        </>
                      )}
                    </div>
                    {p.mode === 'schedule' && <input type="datetime-local" className="input md:w-60" value={p.scheduled_at} onChange={(e) => setPlan({ scheduled_at: e.target.value })} />}
                    {!ok && <p className="text-xs text-slate-500 md:ml-auto md:max-w-xs">{p.mode === 'schedule' ? "At this time it moves to Ready to share, and you can add a phone calendar reminder." : 'You share it in one tap from your phone, with the caption and your tracked listing link.'}</p>}
                  </div>
                );
              })}
              <p className="text-xs text-slate-500">Times are in your local time zone (Ghana time is GMT).</p>
            </div>
          )
        )}

        {step === 7 && (
          <div className="space-y-4">
            {result ? (
              <div className="space-y-3">
                <h3 className="font-display text-xl font-bold">Publishing status</h3>
                {result.map((r) => (
                  <div key={r.platform} className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
                    <PlatformBadge id={r.platform} /> <b className="text-sm">{platformById(r.platform)?.name}</b>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold capitalize">{r.status.replace(/_/g, ' ')}</span>
                    {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-sky-700">View post <ExternalLink className="h-3 w-3" /></a>}
                    {r.error && <p className="w-full text-xs text-slate-600">{r.error}</p>}
                  </div>
                ))}
                <p className="text-sm text-slate-600">A post shows "published" only after the platform confirms it. Track everything under <Link className="font-semibold text-gold-700" to={`/campaigns/${d.id}`}>this campaign</Link>.</p>
              </div>
            ) : (
              <>
                <h3 className="font-display text-xl font-bold">Review and approve</h3>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <Summary k="Campaign" v={d.title || d.property.name || '—'} />
                  <Summary k="Property" v={d.property.name || '—'} />
                  <Summary k="Materials" v={`${d.files.length} file(s)`} />
                  <Summary k="Approved captions" v={`${d.platforms.filter((p) => captionFor(d.captions, p)).length} of ${d.platforms.length} platforms`} />
                  <Summary k="Audiences" v={d.audiences.length ? `${d.audiences.length} selected` : 'None selected'} />
                  <Summary k="Schedule" v={d.plans.map((p) => `${platformById(p.platform)?.short}: ${p.mode === 'schedule' ? new Date(p.scheduled_at).toLocaleString() : p.mode === 'now' ? 'now' : 'manual'}`).join(' · ') || '—'} />
                </dl>
                <Notice kind="warn">
                  Approving creates a shareable listing page for this property and gets each post ready to share with your tracked link.
                  Nothing is posted to any account unless you connected it and chose auto-post. No advertising budget is spent.
                </Notice>
                <button className="btn-gold px-6 h-12 text-base" disabled={saving} onClick={approveAndPublish}>
                  {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />} Approve & get share links
                </button>
              </>
            )}
          </div>
        )}
      </Card>

      <div className="mt-6 flex justify-between">
        <button className="btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft className="h-4 w-4" /> Back</button>
        {step < STEPS.length - 1 && (
          <button className="btn-navy" disabled={!canNext} onClick={() => setStep(step + 1)}>
            Next: {STEPS[step + 1].t} <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
      {step === 1 && !canNext && <p className="mt-2 text-right text-xs text-slate-500">Add a property name to continue.</p>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="label">{label}</label>{children}</div>;
}
function Summary({ k, v }: { k: string; v: string }) {
  return <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt><dd className="mt-0.5 font-medium text-navy-900">{v}</dd></div>;
}
