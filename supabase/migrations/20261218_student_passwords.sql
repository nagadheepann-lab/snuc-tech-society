alter table public.profiles add column password_set_at timestamptz;
update public.profiles p set password_set_at=coalesce(p.admin_password_set_at,now())
from auth.users u where u.id=p.id and u.email_confirmed_at is not null and nullif(u.encrypted_password,'') is not null;
create function app_private.mark_password_set() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.email_confirmed_at is not null and nullif(new.encrypted_password,'') is not null then
   update public.profiles set password_set_at=now() where id=new.id;
 end if;
 return new;
end;
$$;
revoke all on function app_private.mark_password_set() from public,anon,authenticated;
create trigger user_password_changed after update of encrypted_password on auth.users
for each row when (old.encrypted_password is distinct from new.encrypted_password)
execute function app_private.mark_password_set();
