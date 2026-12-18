alter table public.profiles add column if not exists branch text;
alter table public.profiles add column if not exists class_section text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists status_text text;
alter table public.achievements add column if not exists prize_amount numeric(12,2) check (prize_amount >= 0);

grant update(full_name,year,interests,branch,class_section,avatar_url,status_text) on public.profiles to authenticated;

create table if not exists public.friend_requests (
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references public.profiles(id) on delete cascade,
 recipient_id uuid not null references public.profiles(id) on delete cascade,
 sender_email text not null,
 recipient_email text not null,
 status text not null default 'pending' check (status in ('pending','accepted','declined')),
 created_at timestamptz not null default now(),
 responded_at timestamptz,
 check (sender_id <> recipient_id)
);
create unique index if not exists friend_pair_unique on public.friend_requests (least(sender_id,recipient_id),greatest(sender_id,recipient_id));
create index if not exists friend_recipient_status_idx on public.friend_requests(recipient_id,status);
alter table public.friend_requests enable row level security;
revoke all on public.friend_requests from anon,authenticated;
grant select on public.friend_requests to authenticated;
grant update(status,responded_at) on public.friend_requests to authenticated;
create policy friend_parties_read on public.friend_requests for select to authenticated using (sender_id=(select auth.uid()) or recipient_id=(select auth.uid()));
create policy friend_recipient_update on public.friend_requests for update to authenticated using (recipient_id=(select auth.uid()) and status='pending') with check (recipient_id=(select auth.uid()) and status in ('accepted','declined'));

create or replace function public.send_friend_request(target_email text) returns text language plpgsql security definer set search_path = '' as $$
declare target public.profiles%rowtype;
declare own_email text;
begin
 if auth.uid() is null then raise exception 'Sign in first.'; end if;
 select email into own_email from public.profiles where id=auth.uid();
 if target_email is null or lower(trim(target_email)) !~ '^[^@[:space:]]+@snuchennai[.]edu[.]in$' then raise exception 'Enter an SNU Chennai email address.'; end if;
 select * into target from public.profiles where lower(email)=lower(trim(target_email)) and role='student';
 if target.id is null then raise exception 'Your friend needs to create an account first.'; end if;
 if target.id=auth.uid() then raise exception 'You cannot add yourself.'; end if;
 if exists(select 1 from public.friend_requests where (sender_id=auth.uid() and recipient_id=target.id) or (recipient_id=auth.uid() and sender_id=target.id)) then
   raise exception 'A friend request or friendship already exists.';
 end if;
 insert into public.friend_requests(sender_id,recipient_id,sender_email,recipient_email) values(auth.uid(),target.id,own_email,target.email);
 return 'Request sent';
end;
$$;
revoke all on function public.send_friend_request(text) from public,anon;
grant execute on function public.send_friend_request(text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('profile-avatars','profile-avatars',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy avatar_upload on storage.objects for insert to authenticated
with check (bucket_id='profile-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
