begin;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values('bbbbbbbb-2222-4000-8000-000000000001','portal.audit@snuchennai.edu.in',now(),'{}');
select set_config('request.jwt.claim.sub',(select id::text from public.profiles where role='admin' and admin_password_set_at is not null limit 1),true);
select set_config('request.jwt.claim.role','authenticated',true);
set local role authenticated;
do $$begin
 if public.grant_portal_admin(' Portal.Audit@example.org ')<>'added' then raise exception 'Grant failed';end if;
 if public.grant_portal_admin('portal.audit@example.org')<>'already_admin' then raise exception 'Duplicate not idempotent';end if;
 if not exists(select 1 from public.list_portal_admins() where email='portal.audit@example.org' and not is_active) then raise exception 'Invitation missing';end if;
 perform public.grant_portal_admin('portal.audit@snuchennai.edu.in');
 if not exists(select 1 from public.profiles where id='bbbbbbbb-2222-4000-8000-000000000001' and role='admin' and admin_password_set_at is null) then raise exception 'Existing student not promoted with setup required';end if;
 begin perform public.grant_portal_admin('invalid');raise exception 'Invalid email accepted';exception when raise_exception then if sqlerrm<>'Enter a valid email address.' then raise;end if;end;
end$$;
insert into public.event_candidates(id,title,organizer,source_url,source_name,kind,deadline,status,is_important) values('bbbbbbbb-1111-4000-8000-000000000001','Priority Audit 2099','Test','https://example.org/priority-audit','Test','conference','2099-01-10','pending',true);
select public.import_opportunity_candidates('[{"title":"Priority Audit 2099","source_url":"https://example.org/priority-audit","source_name":"WikiCFP","kind":"conference","deadline":"2099-01-10","is_important":false}]');
do $$begin
 if not exists(select 1 from public.event_candidates where id='bbbbbbbb-1111-4000-8000-000000000001' and is_important) then raise exception 'Import cleared admin priority';end if;
 if has_function_privilege('anon','public.grant_portal_admin(text)','execute') or has_table_privilege('authenticated','public.admin_invites','insert') then raise exception 'Invitation privilege exposed';end if;
end$$;
select public.publish_opportunity_candidates(array['bbbbbbbb-1111-4000-8000-000000000001']::uuid[]);
do $$begin
 if not exists(select 1 from public.events where source_url='https://example.org/priority-audit' and is_important) then raise exception 'Priority not published';end if;
end$$;
update public.events set is_important=false where source_url='https://example.org/priority-audit';
select set_config('request.jwt.claim.sub','cccccccc-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.grant_portal_admin('forbidden@example.org');raise exception 'Nonadmin granted access';exception when raise_exception then if sqlerrm<>'Admin access required' then raise;end if;end;
 begin perform public.list_portal_admins();raise exception 'Nonadmin listed admins';exception when raise_exception then if sqlerrm<>'Admin access required' then raise;end if;end;
 update public.events set is_important=true where source_url='https://example.org/priority-audit';
 if found then raise exception 'Nonadmin updated importance';end if;
end$$;
select set_config('request.jwt.claim.sub','bbbbbbbb-2222-4000-8000-000000000001',true);
do $$begin
 if public.is_admin() then raise exception 'Unfinished admin has access';end if;
 begin perform public.grant_portal_admin('forbidden@example.org');raise exception 'Unfinished admin granted access';exception when raise_exception then if sqlerrm<>'Admin access required' then raise;end if;end;
end$$;
select 'PASS: admin grant, normalization, retry, validation, listing, priority publishing and non-admin rejection' as audit_result;
reset role;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values('bbbbbbbb-3333-4000-8000-000000000001','portal.audit@example.org',now(),'{}');
do $$begin
 if not exists(select 1 from public.profiles where id='bbbbbbbb-3333-4000-8000-000000000001' and role='admin' and admin_password_set_at is null) then raise exception 'Invited account signup failed';end if;
end$$;
rollback;
