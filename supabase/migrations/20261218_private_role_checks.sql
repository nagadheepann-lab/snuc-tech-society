create schema if not exists app_private;
revoke all on schema app_private from public,anon;
grant usage on schema app_private to authenticated;

create function app_private.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.profiles where id=(select auth.uid()) and role in ('management','admin'));
$$;
create function app_private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.profiles where id=(select auth.uid()) and role='admin');
$$;
revoke all on function app_private.is_staff(),app_private.is_admin() from public,anon;
grant execute on function app_private.is_staff(),app_private.is_admin() to authenticated;

create or replace function public.is_staff() returns boolean language sql stable security invoker set search_path = '' as $$
 select app_private.is_staff();
$$;
create or replace function public.is_admin() returns boolean language sql stable security invoker set search_path = '' as $$
 select app_private.is_admin();
$$;
