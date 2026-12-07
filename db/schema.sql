-- JLn AudAssist schema (Neon Postgres + Data API + Managed Better Auth)
-- Every user-owned table has RLS keyed to auth.user_id() (the JWT "sub").

create table if not exists public.profiles (
  user_id text primary key default (auth.user_id()),
  full_name text,
  company text,
  phone text,
  timezone text not null default 'Africa/Accra',
  created_at timestamptz not null default now()
);

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  name text not null,
  location text,
  property_type text,
  price numeric,
  currency text not null default 'GHS',
  bedrooms int,
  features text[] not null default '{}',
  contact_info text,
  enquiry_link text,
  created_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  property_id uuid references public.properties(id) on delete set null,
  title text not null,
  objective text,
  status text not null default 'draft'
    check (status in ('draft','scheduled','publishing','published','partially_failed','failed','cancelled')),
  platforms text[] not null default '{}',
  audiences text[] not null default '{}',
  target_locations text[] not null default '{}',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  campaign_id uuid references public.campaigns(id) on delete cascade,
  storage_key text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  kind text not null default 'photo' check (kind in ('video','photo','flyer','graphic','document')),
  created_at timestamptz not null default now()
);

create table if not exists public.captions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  campaign_id uuid references public.campaigns(id) on delete cascade,
  platform text not null,
  style text not null,
  content text not null,
  hashtags text[] not null default '{}',
  approved boolean not null default false,
  source text not null default 'ai' check (source in ('ai','manual')),
  created_at timestamptz not null default now()
);

-- Public view of connected accounts. Access tokens live in private.social_tokens,
-- which the Data API does not expose and only the server function can read.
create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  platform text not null check (platform in ('facebook','instagram','tiktok','youtube','linkedin','whatsapp')),
  account_name text,
  external_id text,
  status text not null default 'pending' check (status in ('pending','connected','expired','revoked','error')),
  scopes text[] not null default '{}',
  last_error text,
  connected_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, platform, external_id)
);

create table if not exists public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  platform text not null,
  social_account_id uuid references public.social_accounts(id) on delete set null,
  content text not null,
  asset_ids uuid[] not null default '{}',
  scheduled_at timestamptz,
  status text not null default 'draft'
    check (status in ('draft','scheduled','publishing','published','failed','cancelled','manual_required')),
  attempts int not null default 0,
  last_error text,
  external_post_id text,
  external_url text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  campaign_id uuid references public.campaigns(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  name text not null,
  email text,
  phone text,
  message text,
  source text not null default 'manual',
  status text not null default 'new'
    check (status in ('new','contacted','interested','viewing_scheduled','converted','not_interested')),
  notes text,
  consent boolean not null default false,
  is_demo boolean not null default false,
  received_at timestamptz not null default now()
);

create table if not exists public.automation_settings (
  user_id text primary key default (auth.user_id()),
  best_time_suggestions boolean not null default true,
  platform_suggestions boolean not null default true,
  auto_caption_drafts boolean not null default true,
  audience_suggestions boolean not null default true,
  performance_monitoring boolean not null default false,
  weekly_reports boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  kind text not null,
  message text not null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  created_at timestamptz not null default now()
);

create schema if not exists private;
revoke all on schema private from public;
create table if not exists private.social_tokens (
  social_account_id uuid primary key references public.social_accounts(id) on delete cascade,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

-- RLS: owner-only on every public table
do $$
declare t text;
begin
  foreach t in array array['profiles','properties','campaigns','assets','captions','social_accounts',
                           'scheduled_posts','leads','automation_settings','activity_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format('create policy owner_all on public.%I for all to authenticated
                    using (user_id = auth.user_id()) with check (user_id = auth.user_id())', t);
  end loop;
end $$;

-- Connection records are created/updated only by the server after OAuth succeeds,
-- so the browser may read and delete (disconnect) but not insert or fake a connection.
drop policy if exists owner_all on public.social_accounts;
create policy owner_select on public.social_accounts for select to authenticated using (user_id = auth.user_id());
create policy owner_delete on public.social_accounts for delete to authenticated using (user_id = auth.user_id());
revoke insert, update on public.social_accounts from authenticated;

-- Publishing status columns are server-controlled; the browser can only create drafts/schedules and cancel.
create or replace function public.guard_post_status() returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated' then
    if new.status not in ('draft','scheduled','cancelled','manual_required') then
      raise exception 'Only the publishing service can set status %', new.status;
    end if;
    if tg_op = 'UPDATE' then
      new.external_post_id := old.external_post_id;
      new.external_url := old.external_url;
      new.published_at := old.published_at;
      new.attempts := old.attempts;
      if old.status in ('publishing','published') then
        raise exception 'This post is already %', old.status;
      end if;
    else
      new.external_post_id := null; new.external_url := null; new.published_at := null; new.attempts := 0;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_post_status on public.scheduled_posts;
create trigger guard_post_status before insert or update on public.scheduled_posts
  for each row execute function public.guard_post_status();

create index if not exists idx_campaigns_user on public.campaigns(user_id, created_at desc);
create index if not exists idx_posts_due on public.scheduled_posts(status, scheduled_at);
create index if not exists idx_leads_user on public.leads(user_id, received_at desc);
create index if not exists idx_assets_campaign on public.assets(campaign_id);
create index if not exists idx_captions_campaign on public.captions(campaign_id);

-- Website enquiry forms post leads to the server function with a per-user form key.
create table if not exists public.lead_forms (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.user_id()),
  name text not null default 'Website enquiry form',
  form_key text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  property_id uuid references public.properties(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.lead_forms enable row level security;
create policy owner_all on public.lead_forms for all to authenticated
  using (user_id = auth.user_id()) with check (user_id = auth.user_id());

-- OAuth state for social connections (server only)
create table if not exists private.oauth_states (
  state text primary key, user_id text not null, platform text not null, return_to text,
  created_at timestamptz not null default now()
);

-- Shareable listing pages and first-party link tracking (no platform connection needed)
alter table public.profiles add column if not exists whatsapp text;
alter table public.properties add column if not exists description text;
alter table public.campaigns add column if not exists slug text unique;
alter table public.campaigns add column if not exists listing_published boolean not null default false;
alter table public.campaigns add column if not exists listing_headline text;
alter table public.campaigns add column if not exists listing_description text;
create table if not exists public.link_events (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  campaign_id uuid references public.campaigns(id) on delete cascade,
  kind text not null check (kind in ('visit','whatsapp_click','call_click','enquiry')),
  src text not null default 'direct',
  visitor_id text,
  created_at timestamptz not null default now()
);
alter table public.link_events enable row level security;
-- Events are written only by the server (public endpoints); owners can read and clear them.
create policy owner_select on public.link_events for select to authenticated using (user_id = auth.user_id());
create policy owner_delete on public.link_events for delete to authenticated using (user_id = auth.user_id());
grant select, delete on public.link_events to authenticated;
create index if not exists idx_link_events on public.link_events(user_id, created_at desc);
create index if not exists idx_link_events_campaign on public.link_events(campaign_id, kind);

-- Tracking accuracy: one-way hash of IP + browser per listing, to count each person once.
alter table public.link_events add column if not exists fp text;
create index if not exists link_events_fp_idx on public.link_events (campaign_id, fp, created_at);
