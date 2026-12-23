-- Admin sign-in attempts, so the limit on wrong passwords is shared by every copy of the website's server.
-- Only a keyed fingerprint of the visitor's address is kept, and site-api deletes it after a day.
create table public.login_attempts (
  id bigint generated always as identity primary key,
  environment text not null check (environment in ('production', 'preview', 'development')),
  address_hash text not null check (address_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
create index on public.login_attempts (environment, address_hash, created_at);
create index on public.login_attempts (created_at);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;
