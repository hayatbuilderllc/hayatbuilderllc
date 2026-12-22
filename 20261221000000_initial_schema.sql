-- Hayat Builder LLC: initial schema with row-level security.
-- Apply with: supabase db push   (or paste into the Supabase SQL editor on a STAGING project first)

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ---------- roles & profiles ----------
create type public.app_role as enum ('admin', 'staff', 'client');
create type public.lead_status as enum ('New enquiry','Contacted','Consultation scheduled','Estimate in progress','Estimate sent','Approved','Project in progress','Completed','Closed');
create type public.booking_status as enum ('requested','confirmed','rescheduled','cancelled','completed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role public.app_role not null default 'client',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.has_role(r public.app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = any(r));
$$;
create or replace function public.my_role() returns public.app_role
language sql stable security definer set search_path = public as $$ select role from public.profiles where id = auth.uid() $$;
create or replace function public.is_staff() returns boolean language sql stable as $$ select public.has_role(array['admin','staff']::public.app_role[]) $$;

create or replace function public.touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- new auth user -> client profile
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name'); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- public content ----------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null, short_description text, body text,
  sort_order int not null default 0, published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.service_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null, county text, state text not null default 'NJ',
  confirmed boolean not null default false,  -- only confirmed areas are shown publicly
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null, location text, category text, description text, scope text[],
  stage text not null default 'Consultation' check (stage in ('Consultation','Planning','Construction','Final Handover')),
  progress int not null default 0 check (progress between 0 and 100),
  started_on date, completed_on date,
  is_public boolean not null default false,   -- shown in the public portfolio only when verified
  verified_by_company boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.project_members (
  project_id uuid references public.projects(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  primary key (project_id, user_id)
);
create table public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  storage_path text not null, alt text not null,
  kind text not null default 'completed' check (kind in ('completed','progress','before','after')),
  pair_key text,              -- links a before image with its after image of the same view
  is_public boolean not null default false, sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null, due_on date, done boolean not null default false, sort_order int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.project_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid references public.profiles(id), body text not null,
  created_at timestamptz not null default now()
);
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null, storage_path text not null, uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  sender_id uuid not null references public.profiles(id), body text not null check (length(body) between 1 and 5000),
  read_at timestamptz, created_at timestamptz not null default now()
);
create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null, body text not null, rating int check (rating between 1 and 5),
  project_id uuid references public.projects(id) on delete set null, location text,
  permission_confirmed boolean not null default false,   -- must be true to publish
  video_path text, published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (not published or permission_confirmed)
);
create table public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null, excerpt text, body text not null, cover_path text,
  published_at timestamptz, author_id uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.website_settings (
  key text primary key, value jsonb not null, updated_at timestamptz not null default now()
);

-- ---------- leads ----------
create table public.customer_enquiries (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  name text not null check (length(name) between 1 and 200),
  phone text not null, email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  service text, message text not null check (length(message) <= 5000),
  status public.lead_status not null default 'New enquiry',
  consent boolean not null check (consent), ip_hash text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.estimate_requests (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  service text not null, property_type text, location text, zip text check (zip is null or zip ~ '^\d{5}$'),
  size text, area text, budget_preference text, timeline text, details text check (length(details) <= 10000),
  name text not null, phone text not null, email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  file_paths text[] not null default '{}',
  status public.lead_status not null default 'New enquiry',
  assigned_to uuid references public.profiles(id), notes text,
  consent boolean not null check (consent), ip_hash text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  consultation_type text not null,
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  timezone text not null default 'America/New_York',
  name text not null, phone text not null, email text not null, zip text, details text,
  user_id uuid references public.profiles(id),
  status public.booking_status not null default 'requested',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  -- double-booking prevention: no two confirmed/rescheduled appointments may overlap
  exclude using gist (tstzrange(starts_at, ends_at) with &&) where (status in ('confirmed','rescheduled'))
);

-- ---------- audit ----------
create table public.audit_log (
  id bigserial primary key, actor_id uuid, action text not null, table_name text not null,
  row_id text, old_data jsonb, new_data jsonb, created_at timestamptz not null default now()
);
create or replace function public.audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log(actor_id, action, table_name, row_id, old_data, new_data)
  values (auth.uid(), tg_op, tg_table_name, coalesce((case when tg_op='DELETE' then old.id else new.id end)::text, null),
          case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

-- triggers
do $$ declare t text; begin
  foreach t in array array['profiles','services','service_areas','projects','project_milestones','testimonials','blog_posts','customer_enquiries','estimate_requests','appointments'] loop
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch()', t);
  end loop;
  foreach t in array array['profiles','projects','testimonials','estimate_requests','appointments','documents','blog_posts'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit()', t);
  end loop;
end $$;

-- indexes
create index on public.estimate_requests (status, created_at desc);
create index on public.customer_enquiries (status, created_at desc);
create index on public.appointments (starts_at);
create index on public.project_images (project_id, sort_order);
create index on public.project_updates (project_id, created_at desc);
create index on public.messages (project_id, created_at);
create index on public.documents (project_id);
create index on public.project_members (user_id);

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.service_areas enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_images enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_updates enable row level security;
alter table public.documents enable row level security;
alter table public.messages enable row level security;
alter table public.testimonials enable row level security;
alter table public.blog_posts enable row level security;
alter table public.website_settings enable row level security;
alter table public.customer_enquiries enable row level security;
alter table public.estimate_requests enable row level security;
alter table public.appointments enable row level security;
alter table public.audit_log enable row level security;

create or replace function public.is_member(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.project_members where project_id = p and user_id = auth.uid());
$$;

-- profiles: self read; staff read all; only admins change roles
create policy "own profile" on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy "update own name" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = public.my_role());
create policy "admin manages profiles" on public.profiles for all using (public.has_role(array['admin']::public.app_role[]));

-- public content: anyone reads published rows, staff manage
create policy "read services" on public.services for select using (published or public.is_staff());
create policy "staff services" on public.services for all using (public.is_staff()) with check (public.is_staff());
create policy "read areas" on public.service_areas for select using (confirmed or public.is_staff());
create policy "staff areas" on public.service_areas for all using (public.is_staff()) with check (public.is_staff());
create policy "read testimonials" on public.testimonials for select using ((published and permission_confirmed) or public.is_staff());
create policy "staff testimonials" on public.testimonials for all using (public.is_staff()) with check (public.is_staff());
create policy "read posts" on public.blog_posts for select using ((published_at is not null and published_at <= now()) or public.is_staff());
create policy "staff posts" on public.blog_posts for all using (public.is_staff()) with check (public.is_staff());
create policy "read settings" on public.website_settings for select using (true);
create policy "admin settings" on public.website_settings for all using (public.has_role(array['admin']::public.app_role[]));

-- projects: public portfolio rows, members see their own, staff manage
create policy "read projects" on public.projects for select using ((is_public and verified_by_company) or public.is_member(id) or public.is_staff());
create policy "staff projects" on public.projects for all using (public.is_staff()) with check (public.is_staff());
create policy "members see membership" on public.project_members for select using (user_id = auth.uid() or public.is_staff());
create policy "staff membership" on public.project_members for all using (public.is_staff()) with check (public.is_staff());
create policy "read images" on public.project_images for select using (is_public or public.is_member(project_id) or public.is_staff());
create policy "staff images" on public.project_images for all using (public.is_staff()) with check (public.is_staff());
create policy "read milestones" on public.project_milestones for select using (public.is_member(project_id) or public.is_staff());
create policy "staff milestones" on public.project_milestones for all using (public.is_staff()) with check (public.is_staff());
create policy "read updates" on public.project_updates for select using (public.is_member(project_id) or public.is_staff());
create policy "staff updates" on public.project_updates for all using (public.is_staff()) with check (public.is_staff());
create policy "read documents" on public.documents for select using (public.is_member(project_id) or public.is_staff());
create policy "staff documents" on public.documents for all using (public.is_staff()) with check (public.is_staff());
create policy "read messages" on public.messages for select using (public.is_member(project_id) or public.is_staff());
create policy "send messages" on public.messages for insert with check (sender_id = auth.uid() and (public.is_member(project_id) or public.is_staff()));

-- leads & bookings: written only by the server (service role); staff read/update; clients see own bookings
create policy "staff enquiries" on public.customer_enquiries for all using (public.is_staff()) with check (public.is_staff());
create policy "staff estimates" on public.estimate_requests for all using (public.is_staff()) with check (public.is_staff());
create policy "staff appointments" on public.appointments for all using (public.is_staff()) with check (public.is_staff());
create policy "own appointments" on public.appointments for select using (user_id = auth.uid());
create policy "admin audit" on public.audit_log for select using (public.has_role(array['admin']::public.app_role[]));

-- ---------- storage ----------
insert into storage.buckets (id, name, public) values ('public-media', 'public-media', true) on conflict do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('private-uploads', 'private-uploads', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf']) on conflict do nothing;
create policy "staff write public media" on storage.objects for all using (bucket_id = 'public-media' and public.is_staff()) with check (bucket_id = 'public-media' and public.is_staff());
create policy "staff read private" on storage.objects for select using (bucket_id = 'private-uploads' and public.is_staff());
-- client documents live under private-uploads/projects/<project_id>/...
create policy "members read project files" on storage.objects for select
  using (bucket_id = 'private-uploads' and (storage.foldername(name))[1] = 'projects' and public.is_member(((storage.foldername(name))[2])::uuid));
