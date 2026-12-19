-- Privileged mutations stay in a private schema; public entry points enforce identity.
alter table public.admin_invites add column granted_by uuid references public.profiles(id) on delete set null;
create function app_private.grant_portal_admin(target_email text) returns text
language plpgsql security definer set search_path='' as $$
declare address text:=lower(trim(target_email)); existing_admin boolean;
begin
 if not app_private.is_admin() then raise exception 'Admin access required';end if;
 if address is null or length(address)>254 or address !~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$' then raise exception 'Enter a valid email address.';end if;
 perform pg_advisory_xact_lock(hashtextextended(address,741));
 select exists(select 1 from public.admin_invites where email=address) into existing_admin;
 insert into public.admin_invites(email,granted_by) values(address,auth.uid()) on conflict(email) do nothing;
 -- Existing student accounts retain their work, but must complete admin password setup.
 update public.profiles set role='admin',admin_password_set_at=null where lower(email)=address and role<>'admin';
 return case when existing_admin then 'already_admin' else 'added' end;
end;$$;
create function public.grant_portal_admin(target_email text) returns text
language sql security invoker set search_path='' as $$select app_private.grant_portal_admin(target_email);$$;
create function app_private.list_portal_admins() returns table(email text,created_at timestamptz,is_active boolean)
language plpgsql security definer set search_path='' as $$
begin
 if not app_private.is_admin() then raise exception 'Admin access required';end if;
 return query select i.email,i.created_at,exists(select 1 from public.profiles p where lower(p.email)=i.email and p.role='admin' and p.admin_password_set_at is not null) from public.admin_invites i order by i.created_at desc,i.email;
end;$$;
create function public.list_portal_admins() returns table(email text,created_at timestamptz,is_active boolean)
language sql security invoker set search_path='' as $$select * from app_private.list_portal_admins();$$;
revoke all on function app_private.grant_portal_admin(text),public.grant_portal_admin(text),app_private.list_portal_admins(),public.list_portal_admins() from public,anon;
grant execute on function app_private.grant_portal_admin(text),public.grant_portal_admin(text),app_private.list_portal_admins(),public.list_portal_admins() to authenticated;
