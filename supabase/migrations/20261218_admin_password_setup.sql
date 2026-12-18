-- Admins enter with an email code once, then set a password before admin data is accessible.
alter table public.profiles add column admin_password_set_at timestamptz;

create or replace function app_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and admin_password_set_at is not null
  );
$$;

create or replace function app_private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and (role = 'management' or (role = 'admin' and admin_password_set_at is not null))
  );
$$;

create or replace function public.complete_admin_setup() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare completed_at timestamptz;
begin
  if not exists (
    select 1 from auth.users u join public.profiles p on p.id = u.id
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
      and nullif(u.encrypted_password, '') is not null and p.role = 'admin'
  ) then
    raise exception 'Verified admin account and password required.';
  end if;

  update public.profiles
  set admin_password_set_at = coalesce(admin_password_set_at, now())
  where id = (select auth.uid()) and role = 'admin'
  returning admin_password_set_at into completed_at;
  return completed_at;
end;
$$;
revoke all on function public.complete_admin_setup() from public, anon;
grant execute on function public.complete_admin_setup() to authenticated;
