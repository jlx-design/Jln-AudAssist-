import { api, db, logActivity, must } from './neon';
import type { Asset, Campaign, Caption, GeneratedCaption, Property, ScheduledPost } from './types';

export type AssetKind = Asset['kind'];

export interface LocalFile {
  localId: string;
  file?: File;            // present until uploaded
  asset?: Asset;          // present once stored
  previewUrl?: string;    // object URL or signed URL
  kind: AssetKind;
  progress?: number;
  error?: string;
}

export interface PropertyForm {
  id?: string;
  name: string;
  location: string;
  property_type: string;
  price: string;
  currency: string;
  bedrooms: string;
  features: string;       // comma or newline separated
  contact_info: string;
  enquiry_link: string;
  description: string;
}

export interface CaptionDraft {
  id?: string;
  platform: string;
  style: string;
  content: string;
  hashtags: string[];
  approved: boolean;
  source: 'ai' | 'manual';
}

export interface PostPlan {
  platform: string;
  mode: 'now' | 'schedule' | 'manual';
  scheduled_at: string; // datetime-local value
}

export interface CampaignDraft {
  id?: string;
  title: string;
  objective: string;
  platforms: string[];
  audiences: string[];
  target_locations: string[];
  property: PropertyForm;
  files: LocalFile[];
  captions: CaptionDraft[];
  plans: PostPlan[];
  status: string;
}

export const emptyProperty = (): PropertyForm => ({
  name: '', location: '', property_type: '', price: '', currency: 'GHS', bedrooms: '',
  features: '', contact_info: '', enquiry_link: '', description: '',
});

export const emptyDraft = (): CampaignDraft => ({
  title: '', objective: 'leads', platforms: [], audiences: [], target_locations: ['Greater Accra'],
  property: emptyProperty(), files: [], captions: [], plans: [], status: 'draft',
});

export function guessKind(file: File): AssetKind {
  const n = file.name.toLowerCase();
  if (file.type.startsWith('video/')) return 'video';
  if (/flyer|poster|brochure/.test(n)) return 'flyer';
  if (file.type === 'application/pdf' || /\.(docx?|pptx?|xlsx?)$/.test(n)) return 'document';
  if (/graphic|banner|promo|ad[-_ ]/.test(n)) return 'graphic';
  if (file.type.startsWith('image/')) return 'photo';
  return 'document';
}

export const splitList = (s: string) => s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);

export function propertyToForm(p: Property): PropertyForm {
  return {
    id: p.id, name: p.name, location: p.location ?? '', property_type: p.property_type ?? '',
    price: p.price != null ? String(p.price) : '', currency: p.currency, bedrooms: p.bedrooms != null ? String(p.bedrooms) : '',
    features: (p.features ?? []).join(', '), contact_info: p.contact_info ?? '', enquiry_link: p.enquiry_link ?? '', description: p.description ?? '',
  };
}

/** The property facts sent to the AI. Only what the user supplied; empty fields are omitted. */
export function propertyFacts(p: PropertyForm) {
  const facts: Record<string, unknown> = {};
  if (p.name) facts.name = p.name;
  if (p.location) facts.location = p.location;
  if (p.property_type) facts.property_type = p.property_type;
  if (p.price) facts.asking_price = `${p.currency} ${Number(p.price).toLocaleString('en-GH')}`;
  if (p.bedrooms) facts.bedrooms = Number(p.bedrooms);
  const f = splitList(p.features);
  if (f.length) facts.features = f;
  if (p.contact_info) facts.contact = p.contact_info;
  if (p.enquiry_link) facts.enquiry_link = p.enquiry_link;
  if (p.description) facts.description = p.description;
  return facts;
}

export async function signedUrls(keys: string[]): Promise<Record<string, string>> {
  if (!keys.length) return {};
  const res = await api<{ urls: Record<string, string> }>('/assets/view', { keys });
  return res.urls;
}

export async function uploadFile(file: File, campaignId: string, onProgress: (pct: number) => void): Promise<string> {
  const { url, key } = await api<{ url: string; key: string }>('/uploads/sign', {
    fileName: file.name, mimeType: file.type || 'application/octet-stream', size: file.size, campaignId,
  });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('content-type', file.type || 'application/octet-stream');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Upload failed: network error'));
    xhr.send(file);
  });
  return key;
}

async function saveProperty(p: PropertyForm): Promise<string | null> {
  if (!p.name.trim()) return p.id ?? null;
  const row = {
    name: p.name.trim(), location: p.location || null, property_type: p.property_type || null,
    price: p.price ? Number(p.price) : null, currency: p.currency || 'GHS', bedrooms: p.bedrooms ? Number(p.bedrooms) : null,
    features: splitList(p.features), contact_info: p.contact_info || null, enquiry_link: p.enquiry_link || null, description: p.description || null,
  };
  if (p.id) {
    must(await db.from('properties').update(row).eq('id', p.id));
    return p.id;
  }
  const created = must(await db.from('properties').insert(row).select('id').single()) as { id: string };
  return created.id;
}

/** Persists the campaign, property, uploads and captions. Returns the updated draft. */
export async function saveCampaign(
  d: CampaignDraft,
  onFile: (localId: string, patch: Partial<LocalFile>) => void,
): Promise<CampaignDraft> {
  const property_id = await saveProperty(d.property);
  const title = d.title.trim() || d.property.name.trim() || 'Untitled campaign';
  const row = {
    title, objective: d.objective, platforms: d.platforms, audiences: d.audiences,
    target_locations: d.target_locations, property_id, updated_at: new Date().toISOString(),
  };
  let id = d.id;
  if (id) must(await db.from('campaigns').update(row).eq('id', id));
  else {
    const c = must(await db.from('campaigns').insert({ ...row, status: 'draft' }).select('id').single()) as { id: string };
    id = c.id;
    await logActivity('campaign', `Created campaign “${title}”`, id);
  }

  // Upload any new files
  const files: LocalFile[] = [];
  for (const f of d.files) {
    if (f.asset || !f.file) { files.push(f); continue; }
    try {
      const key = await uploadFile(f.file, id!, (pct) => onFile(f.localId, { progress: pct }));
      const asset = must(await db.from('assets').insert({
        campaign_id: id, storage_key: key, file_name: f.file.name, mime_type: f.file.type || null,
        size_bytes: f.file.size, kind: f.kind,
      }).select('*').single()) as Asset;
      const nf = { ...f, asset, file: undefined, progress: 100, error: undefined };
      onFile(f.localId, nf);
      files.push(nf);
    } catch (e) {
      const nf = { ...f, error: e instanceof Error ? e.message : 'Upload failed' };
      onFile(f.localId, nf);
      files.push(nf);
    }
  }
  // Persist kind edits on already-uploaded assets
  for (const f of files) {
    if (f.asset && f.asset.kind !== f.kind) {
      must(await db.from('assets').update({ kind: f.kind }).eq('id', f.asset.id));
      f.asset = { ...f.asset, kind: f.kind };
    }
  }

  // Replace captions with the current set
  must(await db.from('captions').delete().eq('campaign_id', id!));
  let captions: CaptionDraft[] = [];
  if (d.captions.length) {
    const saved = must(await db.from('captions').insert(d.captions.map((c) => ({
      campaign_id: id, platform: c.platform, style: c.style, content: c.content,
      hashtags: c.hashtags, approved: c.approved, source: c.source,
    }))).select('*')) as Caption[];
    captions = saved.map((c) => ({ id: c.id, platform: c.platform, style: c.style, content: c.content, hashtags: c.hashtags, approved: c.approved, source: c.source }));
  }
  return { ...d, id, title, files, captions, property: { ...d.property, id: property_id ?? undefined } };
}

export async function loadCampaign(id: string): Promise<CampaignDraft> {
  const c = must(await db.from('campaigns').select('*, properties(*)').eq('id', id).single()) as Campaign;
  const assets = must(await db.from('assets').select('*').eq('campaign_id', id).order('created_at')) as Asset[];
  const caps = must(await db.from('captions').select('*').eq('campaign_id', id).order('created_at')) as Caption[];
  const posts = must(await db.from('scheduled_posts').select('*').eq('campaign_id', id)) as ScheduledPost[];
  let urls: Record<string, string> = {};
  try { urls = await signedUrls(assets.map((a) => a.storage_key)); } catch { /* previews unavailable */ }
  return {
    id: c.id, title: c.title, objective: c.objective ?? 'leads', platforms: c.platforms, audiences: c.audiences,
    target_locations: c.target_locations, status: c.status,
    property: c.properties ? propertyToForm(c.properties) : emptyProperty(),
    files: assets.map((a) => ({ localId: a.id, asset: a, kind: a.kind, previewUrl: urls[a.storage_key] })),
    captions: caps.map((x) => ({ id: x.id, platform: x.platform, style: x.style, content: x.content, hashtags: x.hashtags, approved: x.approved, source: x.source })),
    plans: posts.filter((p) => ['draft', 'scheduled', 'manual_required'].includes(p.status)).map((p) => ({
      platform: p.platform,
      mode: p.status === 'manual_required' ? 'manual' : p.status === 'scheduled' ? 'schedule' : 'now',
      scheduled_at: p.scheduled_at ? toLocalInput(new Date(p.scheduled_at)) : '',
    })),
  };
}

export function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface GenerateRequest {
  property: Record<string, unknown>;
  objective: string;
  audiences: string[];
  locations: string[];
  platforms: string[];
  styles: string[];
  assetKinds: string[];
  extraNotes?: string;
}

export async function generateCaptions(req: GenerateRequest): Promise<GeneratedCaption[]> {
  const res = await api<{ captions: GeneratedCaption[] }>('/captions/generate', req);
  return res.captions;
}

/** The approved caption for a platform, or the first one. */
export function captionFor(captions: CaptionDraft[], platform: string) {
  const list = captions.filter((c) => c.platform === platform);
  return list.find((c) => c.approved) ?? null;
}

export function fullText(c: CaptionDraft) {
  const tags = c.hashtags.length ? '\n\n' + c.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ') : '';
  return c.content + tags;
}
