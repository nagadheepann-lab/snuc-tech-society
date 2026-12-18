-- Mark setup complete only when Supabase Auth actually changes the password hash.
create function app_private.mark_admin_password_set() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null then
    update public.profiles
    set admin_password_set_at = coalesce(admin_password_set_at, now())
    where id = new.id and role = 'admin';
  end if;
  return new;
end;
$$;
revoke all on function app_private.mark_admin_password_set() from public, anon, authenticated;

create trigger admin_password_changed
after update of encrypted_password on auth.users
for each row when (old.encrypted_password is distinct from new.encrypted_password)
execute function app_private.mark_admin_password_set();

drop function public.complete_admin_setup();
