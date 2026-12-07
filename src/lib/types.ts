export type PlatformId = 'facebook' | 'instagram' | 'tiktok' | 'youtube' | 'linkedin' | 'whatsapp';

export interface Property {
  id: string;
  name: string;
  location: string | null;
  property_type: string | null;
  price: number | null;
  currency: string;
  bedrooms: number | null;
  features: string[];
  contact_info: string | null;
  enquiry_link: string | null;
  description?: string | null;
  created_at: string;
}

export interface Campaign {
  id: string;
  property_id: string | null;
  title: string;
  objective: string | null;
  status: string;
  platforms: string[];
  audiences: string[];
  target_locations: string[];
  is_demo: boolean;
  slug: string | null;
  listing_published: boolean;
  listing_headline: string | null;
  listing_description: string | null;
  created_at: string;
  updated_at: string;
  properties?: Property | null;
}

export interface Asset {
  id: string;
  campaign_id: string | null;
  storage_key: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  kind: 'video' | 'photo' | 'flyer' | 'graphic' | 'document';
  created_at: string;
}

export interface Caption {
  id: string;
  campaign_id: string | null;
  platform: string;
  style: string;
  content: string;
  hashtags: string[];
  approved: boolean;
  source: 'ai' | 'manual';
  created_at: string;
}

export interface SocialAccount {
  id: string;
  platform: PlatformId;
  account_name: string | null;
  external_id: string | null;
  status: 'pending' | 'connected' | 'expired' | 'revoked' | 'error';
  scopes: string[];
  last_error: string | null;
  connected_at: string | null;
  expires_at: string | null;
}

export interface ScheduledPost {
  id: string;
  campaign_id: string;
  platform: string;
  social_account_id: string | null;
  content: string;
  asset_ids: string[];
  scheduled_at: string | null;
  status: string;
  attempts: number;
  last_error: string | null;
  external_post_id: string | null;
  external_url: string | null;
  published_at: string | null;
  created_at: string;
  campaigns?: { title: string; is_demo: boolean } | null;
}

export interface Lead {
  id: string;
  campaign_id: string | null;
  property_id: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  source: string;
  status: string;
  notes: string | null;
  consent: boolean;
  is_demo: boolean;
  received_at: string;
  properties?: { name: string } | null;
}

export interface GeneratedCaption {
  platform: string;
  style: string;
  caption: string;
  hashtags: string[];
}

export interface LinkEvent {
  id: string;
  campaign_id: string | null;
  kind: 'visit' | 'whatsapp_click' | 'call_click' | 'enquiry';
  src: string;
  created_at: string;
}
