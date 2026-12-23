-- Hayat Builder LLC: website enquiries and consultation bookings.
-- Nothing here is readable or writable with the public API key. The only way in is the site-api Edge Function,
-- which the website's own server functions call with a private key (its hash is in site_keys).

create extension if not exists btree_gist with schema extensions;

-- New tables start closed to the public roles, even if someone forgets row-level security.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- Estimate requests and contact messages.
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  environment text not null check (environment in ('production', 'preview', 'development')), -- test copies of the site never mix with live data
  reference text not null unique check (reference ~ '^HB-(EST|MSG)-\d{6}-[0-9A-Z]{3}$'),
  kind text not null check (kind in ('estimate', 'message')),
  name text not null check (length(name) between 1 and 200),
  phone text not null check (length(phone) between 10 and 40),
  email text check (length(email) <= 200),
  service text check (length(service) <= 100),
  property_type text check (length(property_type) <= 100),
  location text check (length(location) <= 300),
  zip text check (zip ~ '^\d{5}$'),
  size text check (length(size) <= 200),
  budget text check (length(budget) <= 100),
  timeline text check (length(timeline) <= 100),
  message text check (length(message) <= 5000),
  files jsonb not null default '[]',
  status text not null default 'New enquiry' check (status in ('New enquiry','Contacted','Consultation scheduled','Estimate in progress','Estimate sent','Approved','Project in progress','Completed','Closed')),
  notes text not null default '' check (length(notes) <= 5000),
  consent_at timestamptz, -- set when the visitor ticked the privacy box
  ip_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Consultation requests. A time is only taken once a booking is confirmed.
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  environment text not null check (environment in ('production', 'preview', 'development')),
  reference text not null unique check (reference ~ '^HB-BKG-\d{6}-[0-9A-Z]{3}$'),
  consultation_type text not null check (length(consultation_type) <= 100),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  name text not null check (length(name) between 1 and 200),
  phone text not null check (length(phone) between 10 and 40),
  email text check (length(email) <= 200),
  zip text check (zip ~ '^\d{5}$'),
  message text check (length(message) <= 5000),
  status text not null default 'Requested' check (status in ('Requested','Confirmed','Completed','Cancelled')),
  notes text not null default '' check (length(notes) <= 5000),
  consent_at timestamptz, -- set when the visitor ticked the privacy box
  ip_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_no_overlap exclude using gist (environment with =, tstzrange(starts_at, ends_at) with &&) where (status = 'Confirmed')
);

create table public.site_keys (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'), -- SHA-256 of SITE_API_KEY in Vercel
  created_at timestamptz not null default now()
);

create trigger touch before update on public.enquiries for each row execute function public.touch();
create trigger touch before update on public.bookings for each row execute function public.touch();
create index on public.enquiries (environment, created_at desc);
create index on public.enquiries (ip_hash, created_at);
create index on public.bookings (environment, created_at desc);
create index on public.bookings (ip_hash, created_at);

-- Row-level security with no policies: the public and signed-in roles get nothing.
alter table public.enquiries enable row level security;
alter table public.bookings enable row level security;
alter table public.site_keys enable row level security;
revoke all on public.enquiries, public.bookings, public.site_keys from anon, authenticated;
revoke execute on function public.touch() from public, anon, authenticated;

-- Photos and plans sent with an estimate request. Private: opened through short-lived links only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('enquiry-files', 'enquiry-files', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf']);
