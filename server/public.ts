/**
 * Public listing pages: no sign-in. Anyone with a campaign's share link can view the
 * listing, and every visit, WhatsApp/call tap and enquiry is recorded for the owner,
 * tagged with the platform the link was shared on (?src=facebook etc.).
 */
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { sql, s3, BUCKET, HttpError, activity } from './shared';

const SOURCES = new Set(['facebook', 'instagram', 'tiktok', 'youtube', 'linkedin', 'whatsapp', 'direct', 'other']);
const src = (s: unknown) => { const v = String(s ?? '').toLowerCase().slice(0, 20); return SOURCES.has(v) ? v : v ? 'other' : 'direct'; };
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '') || null;

// Link-preview crawlers, prefetchers and automated browsers: never counted as people.
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|meta-externalagent|meta-externalfetcher|whatsapp\/|telegram|discord|skype|headless|lighthouse|python|curl|wget|go-http|axios|node-fetch|java\//i;

/** One-way hash of IP + browser + listing, so one phone counts once even if storage is cleared. Not reversible to the IP. */
async function fingerprint(req: Request, campaignId: string) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || '';
  const ua = req.headers.get('user-agent') ?? '';
  if (!ip && !ua) return null;
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${campaignId}|${ip}|${ua}`));
  return Array.from(new Uint8Array(d).slice(0, 12), (x) => x.toString(16).padStart(2, '0')).join('');
}

interface Listing {
  id: string; user_id: string; title: string; listing_headline: string | null; listing_description: string | null;
  name: string | null; location: string | null; property_type: string | null; price: string | null; currency: string | null;
  bedrooms: number | null; features: string[] | null; description: string | null; contact_info: string | null;
  full_name: string | null; company: string | null; phone: string | null; whatsapp: string | null;
}

async function findListing(slug: string): Promise<Listing> {
  const rows = (await sql`select c.id, c.user_id, c.title, c.listing_headline, c.listing_description,
      p.name, p.location, p.property_type, p.price::text as price, p.currency, p.bedrooms, p.features, p.description, p.contact_info,
      pr.full_name, pr.company, pr.phone, pr.whatsapp
    from public.campaigns c
    left join public.properties p on p.id = c.property_id
    left join public.profiles pr on pr.user_id = c.user_id
    where c.slug = ${slug} and c.listing_published and not c.is_demo limit 1`) as Listing[];
  if (!rows.length) throw new HttpError(404, 'This listing is not available.');
  return rows[0];
}

const body = async (req: Request) => { try { return (await req.json()) as Record<string, unknown>; } catch { throw new HttpError(400, 'Invalid JSON'); } };

export async function publicRoute(req: Request, p: string) {
  const m = p.match(/^\/public\/listing\/([a-z0-9-]{3,80})$/);
  if (m && req.method === 'GET') {
    const l = await findListing(m[1]);
    const assets = (await sql`select id, storage_key, mime_type, kind, file_name from public.assets
      where campaign_id = ${l.id} and kind <> 'document' order by created_at limit 24`) as { id: string; storage_key: string; mime_type: string | null; kind: string; file_name: string }[];
    const media = await Promise.all(assets.map(async (a) => ({
      id: a.id, kind: a.kind, mime: a.mime_type, name: a.file_name,
      url: await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: a.storage_key }), { expiresIn: 6 * 3600 }),
    })));
    return {
      title: l.listing_headline || l.name || l.title,
      description: l.listing_description || l.description,
      property: { name: l.name, location: l.location, type: l.property_type, price: l.price ? Number(l.price) : null, currency: l.currency ?? 'GHS', bedrooms: l.bedrooms, features: l.features ?? [] },
      agent: { name: l.company || l.full_name, whatsapp: (l.whatsapp || l.phone || '').replace(/[^\d]/g, '') || null, phone: l.phone || l.whatsapp || null, contact: l.contact_info },
      media,
    };
  }

  if (p === '/public/event' && req.method === 'POST') {
    const b = await body(req);
    const kind = String(b.kind);
    if (!['visit', 'whatsapp_click', 'call_click'].includes(kind)) throw new HttpError(400, 'Unknown event');
    const l = await findListing(String(b.slug ?? ''));
    const visitor = str(b.visitor, 64);
    // Not people: crawlers/prefetchers, and the agent's own team checking their link.
    if (BOT_UA.test(req.headers.get('user-agent') ?? '') || b.owner === true) return { ok: true, counted: false };
    const fp = await fingerprint(req, l.id);
    // Count a person at most once per 12 hours per listing (same browser id), and collapse instant double loads,
    // so refreshes, double loads and in-app browser reloads don't inflate the numbers.
    if (kind === 'visit') {
      const dup = await sql`select 1 from public.link_events where campaign_id = ${l.id} and kind = 'visit'
        and ((${visitor}::text is not null and visitor_id = ${visitor} and created_at > now() - interval '12 hours')
          -- Same network + browser only within 30s: catches double loads, but mobile networks in Ghana put many
          -- different people behind one IP, so a longer window would merge real visitors.
          or (${fp}::text is not null and fp = ${fp} and created_at > now() - interval '30 seconds')) limit 1`;
      if (dup.length) return { ok: true, counted: false };
    } else {
      const dup = await sql`select 1 from public.link_events where campaign_id = ${l.id} and kind = ${kind}
        and created_at > now() - interval '10 minutes'
        and ((${visitor}::text is not null and visitor_id = ${visitor}) or (${fp}::text is not null and fp = ${fp})) limit 1`;
      if (dup.length) return { ok: true, counted: false };
    }
    await sql`insert into public.link_events (user_id, campaign_id, kind, src, visitor_id, fp) values (${l.user_id}, ${l.id}, ${kind}, ${src(b.src)}, ${visitor}, ${fp})`;
    return { ok: true };
  }

  if (p === '/public/enquiry' && req.method === 'POST') {
    const b = await body(req);
    if (b.website) return { ok: true }; // honeypot for bots
    const l = await findListing(String(b.slug ?? ''));
    const name = str(b.name, 200);
    const phone = str(b.phone, 50);
    const email = str(b.email, 200);
    if (!name) throw new HttpError(400, 'Please enter your name.');
    if (!phone && !email) throw new HttpError(400, 'Please enter a phone number or email so the agent can reach you.');
    if (!b.consent) throw new HttpError(400, 'Please agree to be contacted about this property.');
    const s = src(b.src);
    const recent = await sql`select 1 from public.leads where campaign_id = ${l.id} and coalesce(phone,'') = ${phone ?? ''} and coalesce(email,'') = ${email ?? ''} and received_at > now() - interval '10 minutes' limit 1`;
    if (recent.length) return { ok: true };
    await sql`insert into public.leads (user_id, campaign_id, property_id, name, email, phone, message, source, consent)
      select ${l.user_id}, ${l.id}, c.property_id, ${name}, ${email}, ${phone}, ${str(b.message, 4000)}, ${s}, true from public.campaigns c where c.id = ${l.id}`;
    await sql`insert into public.link_events (user_id, campaign_id, kind, src, visitor_id) values (${l.user_id}, ${l.id}, 'enquiry', ${s}, ${str(b.visitor, 64)})`;
    await activity(l.user_id, 'lead', `New enquiry from ${name} via your ${s === 'direct' ? 'listing link' : s + ' link'} for “${l.title}”`, l.id);
    return { ok: true };
  }

  throw new HttpError(404, 'Not found');
}
