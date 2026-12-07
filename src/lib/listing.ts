import { db, must } from './neon';
import { platformById } from './constants';

/** Public listing link for a campaign, tagged with where it was shared so visits and enquiries can be attributed. */
export function listingUrl(slug: string, src?: string) {
  const base = window.location.href.split('#')[0].split('?')[0];
  return `${base}#/l/${slug}${src ? `?src=${src}` : ''}`;
}

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 48) || 'listing';

/** Make sure a campaign has a published listing page; returns its slug. */
export async function ensureListing(campaignId: string, title: string): Promise<string> {
  const c = must(await db.from('campaigns').select('slug, listing_published').eq('id', campaignId).single()) as { slug: string | null; listing_published: boolean };
  if (c.slug && c.listing_published) return c.slug;
  const slug = c.slug ?? `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;
  must(await db.from('campaigns').update({ slug, listing_published: true }).eq('id', campaignId));
  return slug;
}

const LINK_LINE: Record<string, string> = {
  instagram: 'Link in bio 👆 or DM us for the full listing:',
  tiktok: 'Full listing and photos:',
  whatsapp: 'See photos, price and book a viewing here:',
};

/** Caption with the tracked listing link added (once). */
export function captionWithLink(content: string, platform: string, slug?: string | null) {
  if (!slug) return content;
  const url = listingUrl(slug, platform);
  if (content.includes(url)) return content;
  return `${content.trim()}\n\n${LINK_LINE[platform] ?? 'View photos, price and enquire:'} ${url}`;
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled';

/**
 * One-tap share through the phone's own share sheet (Facebook, Instagram, WhatsApp, TikTok...).
 * The caption is always copied first, because some apps (Instagram, TikTok) ignore shared text.
 */
export async function sharePost(opts: { text: string; platform: string; mediaUrls: { url: string; name: string; mime: string | null }[] }): Promise<ShareOutcome> {
  try { await navigator.clipboard.writeText(opts.text); } catch { /* clipboard may be blocked */ }
  if (opts.platform === 'whatsapp' && !opts.mediaUrls.length) {
    window.open(`https://wa.me/?text=${encodeURIComponent(opts.text)}`, '_blank');
    return 'shared';
  }
  if (!navigator.share) return 'copied';
  let files: File[] = [];
  try {
    files = await Promise.all(opts.mediaUrls.slice(0, 10).map(async (m) => {
      const r = await fetch(m.url);
      const b = await r.blob();
      return new File([b], m.name, { type: m.mime ?? b.type });
    }));
  } catch { files = []; }
  const title = platformById(opts.platform)?.name;
  try {
    if (files.length && navigator.canShare?.({ files })) await navigator.share({ files, text: opts.text, title });
    else await navigator.share({ text: opts.text, title });
    return 'shared';
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'cancelled';
    return 'copied';
  }
}

export const SOURCE_LABEL = (s: string) => platformById(s)?.name.replace(/ (Page|Professional|Business)$/, '') ?? (s === 'direct' ? 'Direct / unknown' : s.charAt(0).toUpperCase() + s.slice(1));

/** Calendar reminder (.ics) for a post, so the phone's own calendar alerts you when it is due. */
export function downloadReminder(title: string, when: Date, link: string) {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const end = new Date(when.getTime() + 15 * 60000);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JLn AudAssist//EN', 'BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}@jln-audassist`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(when)}`, `DTEND:${fmt(end)}`,
    `SUMMARY:${title.replace(/[,;]/g, ' ')}`, `DESCRIPTION:Open JLn AudAssist and tap Share: ${link}`, `URL:${link}`,
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Time to post', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'jln-audassist-reminder.ics';
  a.click();
}

/** Free (no ad spend) ways to reach each audience. Advice only; nothing is posted automatically. */
export const FREE_REACH: Record<string, { tips: string[]; tags: string[] }> = {
  diaspora: {
    tips: ['Post between 6–9 PM UK time (GMT) and 7–10 PM US Eastern, when diaspora buyers are online.', 'Share in Ghanaian diaspora Facebook groups (search "Ghanaians in UK", "Ghanaians in USA") where property posts are allowed.', 'Mention remote viewing by video call and title verification in the caption.'],
    tags: ['#GhanaDiaspora', '#BuyInGhana', '#GhanaRealEstate', '#HomeInGhana'],
  },
  investors: {
    tips: ['LinkedIn and Facebook investor groups respond best to rental yield and location growth facts you can verify.', 'Post on weekday mornings (8–10 AM GMT).'],
    tags: ['#GhanaInvestment', '#AccraRealEstate', '#PropertyInvestment'],
  },
  intl_investors: {
    tips: ['Use LinkedIn and share in expat groups in Accra.', 'State the currency clearly and mention land title status if you have it.'],
    tags: ['#InvestInGhana', '#AccraProperty', '#AfricaRealEstate'],
  },
  luxury_buyers: {
    tips: ['Instagram Reels and TikTok walkthrough videos perform best; lead with the best room in the first 2 seconds.', 'Post Thursday–Sunday evenings (6–9 PM).'],
    tags: ['#LuxuryHomesGhana', '#EastLegon', '#Cantonments', '#AccraLuxury'],
  },
  apartment_buyers: {
    tips: ['Share to local Accra housing groups on Facebook and to your WhatsApp Status.', 'Include the area name in the first line of the caption.'],
    tags: ['#AccraApartments', '#ApartmentsInAccra', '#GhanaHomes'],
  },
  first_time: {
    tips: ['WhatsApp Status and Facebook groups reach first-time buyers well; mention payment plans only if they are real.', 'Evenings and weekends work best.'],
    tags: ['#FirstHomeGhana', '#AffordableHomesGhana', '#GhanaRealEstate'],
  },
};
