import type { PlatformId } from './types';

export const PLATFORMS: {
  id: PlatformId;
  name: string;
  color: string;
  short: string;
  accountType: string;
  requirements: string[];
  formats: string[];
  captionLimit: number;
}[] = [
  {
    id: 'facebook', name: 'Facebook Page', short: 'FB', color: '#1877F2',
    accountType: 'Facebook Page you manage',
    requirements: [
      'A Meta developer app with Facebook Login for Business',
      'Permissions: pages_show_list, pages_manage_posts, pages_read_engagement',
      'Meta App Review approval before other people can connect their Pages',
    ],
    formats: ['Photo', 'Video', 'Text + link'], captionLimit: 63206,
  },
  {
    id: 'instagram', name: 'Instagram Professional', short: 'IG', color: '#E1306C',
    accountType: 'Instagram Business or Creator account linked to a Facebook Page',
    requirements: [
      'Instagram account switched to Professional (Business or Creator)',
      'Linked to a Facebook Page you manage',
      'Permissions: instagram_basic, instagram_content_publish (Meta App Review)',
      'Media must be reachable at a public URL when publishing',
    ],
    formats: ['Photo', 'Carousel', 'Reel (video)'], captionLimit: 2200,
  },
  {
    id: 'tiktok', name: 'TikTok', short: 'TT', color: '#111111',
    accountType: 'TikTok account (Business recommended)',
    requirements: [
      'A TikTok developer app with the Content Posting API',
      'Scope video.publish; direct posting needs TikTok audit approval',
      'Unaudited apps can only post privately (SELF_ONLY) to the developer account',
    ],
    formats: ['Video', 'Photo carousel'], captionLimit: 2200,
  },
  {
    id: 'youtube', name: 'YouTube', short: 'YT', color: '#FF0000',
    accountType: 'YouTube channel',
    requirements: [
      'Google Cloud project with YouTube Data API v3 enabled',
      'OAuth scope youtube.upload (Google verification for public use)',
      'Unverified projects upload videos as private only',
    ],
    formats: ['Video', 'Short'], captionLimit: 5000,
  },
  {
    id: 'linkedin', name: 'LinkedIn Page', short: 'IN', color: '#0A66C2',
    accountType: 'LinkedIn Company Page where you are an admin',
    requirements: [
      'LinkedIn developer app with the Community Management API product',
      'Scope w_organization_social (requires LinkedIn approval)',
    ],
    formats: ['Photo', 'Video', 'Text + link'], captionLimit: 3000,
  },
  {
    id: 'whatsapp', name: 'WhatsApp Business', short: 'WA', color: '#25D366',
    accountType: 'WhatsApp Business account',
    requirements: [
      'WhatsApp Business Platform (Cloud API) via a Meta app',
      'Marketing messages only to contacts who opted in, using approved templates',
      'Status updates cannot be posted by API; use click-to-chat links and manual sharing',
    ],
    formats: ['Click-to-chat link', 'Template message (opted-in contacts)'], captionLimit: 1024,
  },
];

export const platformById = (id: string) => PLATFORMS.find((p) => p.id === id);

export const CAPTION_STYLES = [
  { id: 'luxury', name: 'Luxury & premium' },
  { id: 'professional', name: 'Professional & informative' },
  { id: 'persuasive', name: 'Engaging & persuasive' },
  { id: 'short', name: 'Short & direct' },
  { id: 'investor', name: 'Investor-focused' },
] as const;

export const AUDIENCES = [
  { id: 'luxury_buyers', name: 'Luxury property buyers' },
  { id: 'apartment_buyers', name: 'Apartment buyers' },
  { id: 'first_time', name: 'First-time home buyers' },
  { id: 'investors', name: 'Property investors' },
  { id: 'diaspora', name: 'Ghanaian diaspora interested in property' },
  { id: 'intl_investors', name: 'International property investors' },
  { id: 'developments', name: 'People interested in property developments' },
  { id: 'renters', name: 'Rental property seekers' },
];

export const LOCATIONS = [
  'Greater Accra', 'East Legon', 'Airport Residential', 'Cantonments', 'Labone', 'Tema', 'Spintex',
  'Kumasi', 'Takoradi', 'Cape Coast', 'Ghana (nationwide)', 'United Kingdom', 'United States',
  'Canada', 'Germany', 'Netherlands', 'Nigeria', 'UAE',
];

export const OBJECTIVES = [
  { id: 'leads', name: 'Generate enquiries & leads' },
  { id: 'awareness', name: 'Brand & property awareness' },
  { id: 'traffic', name: 'Website / listing visits' },
  { id: 'viewings', name: 'Book property viewings' },
  { id: 'engagement', name: 'Engagement (likes, comments, shares)' },
  { id: 'video_views', name: 'Video views' },
];

export const PROPERTY_TYPES = [
  'Luxury villa', 'Detached house', 'Townhouse', 'Apartment', 'Penthouse', 'Duplex',
  'Serviced apartment', 'Land / plot', 'Commercial', 'Mixed-use development', 'Off-plan development',
];

export const LEAD_STATUSES = [
  { id: 'new', name: 'New', cls: 'bg-sky-100 text-sky-800' },
  { id: 'contacted', name: 'Contacted', cls: 'bg-indigo-100 text-indigo-800' },
  { id: 'interested', name: 'Interested', cls: 'bg-amber-100 text-amber-800' },
  { id: 'viewing_scheduled', name: 'Viewing scheduled', cls: 'bg-purple-100 text-purple-800' },
  { id: 'converted', name: 'Converted', cls: 'bg-emerald-100 text-emerald-800' },
  { id: 'not_interested', name: 'Not interested', cls: 'bg-slate-200 text-slate-700' },
] as const;

export const POST_STATUS_CLS: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  scheduled: 'bg-sky-100 text-sky-800',
  publishing: 'bg-amber-100 text-amber-800',
  published: 'bg-emerald-100 text-emerald-800',
  partially_failed: 'bg-orange-100 text-orange-800',
  failed: 'bg-red-100 text-red-700',
  cancelled: 'bg-slate-200 text-slate-500',
  manual_required: 'bg-gold-100 text-gold-700',
};

export const AUDIENCE_HINTS: Record<string, string[]> = {
  'Luxury villa': ['luxury_buyers', 'diaspora', 'intl_investors'],
  Penthouse: ['luxury_buyers', 'diaspora', 'intl_investors'],
  Apartment: ['apartment_buyers', 'first_time', 'investors', 'diaspora'],
  'Serviced apartment': ['investors', 'renters', 'intl_investors'],
  'Off-plan development': ['investors', 'developments', 'diaspora'],
  'Mixed-use development': ['investors', 'developments', 'intl_investors'],
  'Land / plot': ['investors', 'diaspora'],
  Townhouse: ['first_time', 'apartment_buyers', 'diaspora'],
  'Detached house': ['first_time', 'luxury_buyers', 'diaspora'],
  Duplex: ['luxury_buyers', 'diaspora'],
  Commercial: ['investors', 'intl_investors'],
};
