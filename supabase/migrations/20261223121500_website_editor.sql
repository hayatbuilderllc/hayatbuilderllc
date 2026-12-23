-- Website editor in the admin panel: one draft and every published version, for each environment.
-- Closed to the public API key like the other tables: only site-api reads and writes them.
create table public.site_drafts (
  environment text primary key check (environment in ('production', 'preview', 'development')),
  content jsonb not null check (jsonb_typeof(content) = 'object' and octet_length(content::text) < 1000000), -- only what differs from _build/content.py
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
create table public.site_versions (
  id uuid primary key default gen_random_uuid(),
  environment text not null check (environment in ('production', 'preview', 'development')),
  content jsonb not null check (jsonb_typeof(content) = 'object' and octet_length(content::text) < 1000000),
  created_at timestamptz not null default now()
);
create index on public.site_versions (environment, created_at desc);
create trigger touch before update on public.site_drafts for each row execute function public.touch();
alter table public.site_drafts enable row level security;
alter table public.site_versions enable row level security;
revoke all on public.site_drafts, public.site_versions from anon, authenticated;

-- Photos the owner adds for the website. Anyone with the exact address can open one; nobody can list or add them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-photos', 'site-photos', true, 3145728, array['image/jpeg', 'image/webp']);
