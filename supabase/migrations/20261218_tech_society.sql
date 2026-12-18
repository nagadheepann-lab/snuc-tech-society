-- Additive migration for the existing SNUC Tech Society Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.admin_invites (email text primary key, created_at timestamptz not null default now());
alter table public.admin_invites enable row level security;
revoke all on public.admin_invites from public,anon,authenticated;

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists interests text[] not null default '{}';
create unique index if not exists profiles_email_unique on public.profiles(lower(email)) where email is not null;

-- Existing profile permissions allowed self-update of role. Restrict writes to profile fields.
revoke update on public.profiles from authenticated,anon;
grant update(full_name,year,interests) on public.profiles to authenticated;

create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.profiles where id=(select auth.uid()) and role in ('management','admin'));
$$;
revoke all on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.profiles where id=(select auth.uid()) and role='admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare address text := lower(new.email);
declare invited boolean;
begin
 select exists(select 1 from public.admin_invites where email=address) into invited;
 if not invited and address !~ '^[a-z][a-z0-9._-]*[0-9]{8}@snuchennai\.edu\.in$' then
   raise exception 'Use your SNU Chennai student email address.';
 end if;
 insert into public.profiles(id,email,full_name,role)
 values(new.id,address,coalesce(new.raw_user_meta_data->>'full_name',split_part(address,'@',1)),case when invited then 'admin'::public.user_role else 'student'::public.user_role end);
 return new;
end;
$$;
revoke all on function public.handle_new_user() from public;

create table public.events (
 id uuid primary key default gen_random_uuid(), title text not null, organizer text not null, summary text,
 category text, mode text check (mode in ('Online','In person','Hybrid')), location text,
 prize_amount numeric(12,2) check (prize_amount>=0), deadline timestamptz, starts_at timestamptz, ends_at timestamptz,
 team_min smallint check (team_min>0), team_max smallint check (team_max>0), source_name text,
 source_url text not null unique check (source_url ~ '^https?://'), cover_url text,
 status text not null default 'draft' check (status in ('draft','published','archived')),
 created_at timestamptz not null default now()
);
create table public.event_candidates (
 id uuid primary key default gen_random_uuid(), title text not null, organizer text,
 source_url text not null unique check (source_url ~ '^https?://'), source_name text not null, summary text,
 deadline timestamptz, mode text, location text, prize_amount numeric(12,2),
 status text not null default 'pending' check (status in ('pending','rejected','added')),
 created_at timestamptz not null default now()
);
create table public.registrations (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 status text not null default 'interested' check (status in ('interested','applied','selected','participated','completed')),
 created_at timestamptz not null default now(), unique(user_id,event_id)
);
create table public.projects (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 title text not null, summary text not null, cover_url text, demo_url text, repo_url text,
 tags text[] not null default '{}', published boolean not null default true, created_at timestamptz not null default now()
);
create table public.achievements (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 title text not null, description text, organization text, achieved_at date, proof_url text,
 created_at timestamptz not null default now()
);
create index events_status_deadline_idx on public.events(status,deadline);
create index registrations_user_idx on public.registrations(user_id);
create index projects_created_idx on public.projects(created_at desc);
create index achievements_created_idx on public.achievements(created_at desc);
create index candidates_status_created_idx on public.event_candidates(status,created_at desc);

alter table public.events enable row level security;
alter table public.event_candidates enable row level security;
alter table public.registrations enable row level security;
alter table public.projects enable row level security;
alter table public.achievements enable row level security;
revoke all on public.events,public.event_candidates,public.registrations,public.projects,public.achievements from anon,authenticated;
grant select on public.events,public.projects,public.achievements to anon,authenticated;
grant select on public.registrations,public.event_candidates to authenticated;
grant insert,update on public.registrations,public.projects,public.achievements to authenticated;
grant insert,update on public.events,public.event_candidates to authenticated;

create policy events_read on public.events for select to anon,authenticated using (status='published' or public.is_admin());
create policy events_admin_insert on public.events for insert to authenticated with check (public.is_admin());
create policy events_admin_update on public.events for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy candidates_admin_read on public.event_candidates for select to authenticated using (public.is_admin());
create policy candidates_admin_insert on public.event_candidates for insert to authenticated with check (public.is_admin());
create policy candidates_admin_update on public.event_candidates for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy registrations_self_read on public.registrations for select to authenticated using (user_id=(select auth.uid()) or public.is_admin());
create policy registrations_self_insert on public.registrations for insert to authenticated with check (user_id=(select auth.uid()));
create policy registrations_self_update on public.registrations for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy projects_public_read on public.projects for select to anon,authenticated using (published or user_id=(select auth.uid()) or public.is_admin());
create policy projects_self_insert on public.projects for insert to authenticated with check (user_id=(select auth.uid()));
create policy projects_self_update on public.projects for update to authenticated using (user_id=(select auth.uid()) or public.is_admin()) with check (user_id=(select auth.uid()) or public.is_admin());
create policy achievements_public_read on public.achievements for select to anon,authenticated using (true);
create policy achievements_self_insert on public.achievements for insert to authenticated with check (user_id=(select auth.uid()));
create policy achievements_self_update on public.achievements for update to authenticated using (user_id=(select auth.uid()) or public.is_admin()) with check (user_id=(select auth.uid()) or public.is_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('project-images','project-images',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('achievement-proofs','achievement-proofs',true,5242880,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
create policy portfolio_upload on storage.objects for insert to authenticated
with check (bucket_id in ('project-images','achievement-proofs') and (storage.foldername(name))[1]=(select auth.uid())::text);
