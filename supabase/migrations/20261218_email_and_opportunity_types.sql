-- Any prefix is accepted at the SNU Chennai student domain.
-- Explicit admin invitations are allowed at other domains.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare address text := lower(new.email);
declare invited boolean;
begin
 select exists(select 1 from public.admin_invites where email=address) into invited;
 if not invited and address !~ '^[^@[:space:]]+@snuchennai[.]edu[.]in$' then
   raise exception 'Use your SNU Chennai student email address.';
 end if;
 insert into public.profiles(id,email,full_name,role)
 values(new.id,address,coalesce(new.raw_user_meta_data->>'full_name',split_part(address,'@',1)),case when invited then 'admin'::public.user_role else 'student'::public.user_role end);
 return new;
end;
$$;
revoke all on function public.handle_new_user() from public,anon,authenticated;

alter table public.events add column kind text not null default 'hackathon'
 check (kind in ('hackathon','conference','fellowship','olympiad','competition','workshop','event'));
alter table public.event_candidates add column kind text not null default 'hackathon'
 check (kind in ('hackathon','conference','fellowship','olympiad','competition','workshop','event'));
create index events_kind_idx on public.events(kind,status,deadline);
