begin;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
('aaaaaaaa-0000-4000-8000-000000000001','auditstudent1@snuchennai.edu.in',now(),'{}'),
('aaaaaaaa-0000-4000-8000-000000000002','auditstudent2@snuchennai.edu.in',now(),'{}');
insert into public.events(id,title,organizer,kind,source_url,status,deadline) values('aaaaaaaa-0000-4000-8000-000000000003','Audit event','Audit','hackathon','https://example.com/snuc-audit','published',now()+interval '10 days');
update auth.users set encrypted_password='audit-trigger-only' where id='aaaaaaaa-0000-4000-8000-000000000001';
do $$begin if not exists(select 1 from public.profiles where id='aaaaaaaa-0000-4000-8000-000000000001' and password_set_at is not null) then raise exception 'Password marker failed';end if;end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',true);
insert into public.projects(user_id,title,summary,tags,published) values('aaaaaaaa-0000-4000-8000-000000000001','Audit project','Permission audit',array['React','Python'],true);
insert into public.registrations(user_id,event_id,status) values('aaaaaaaa-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000003','applied');
select public.send_friend_request('auditstudent2@snuchennai.edu.in');
do $$begin
 if exists(select 1 from public.event_candidates) then raise exception 'Student can read admin candidates';end if;
 if (select count(*) from public.profiles where id in ('aaaaaaaa-0000-4000-8000-000000000001','aaaaaaaa-0000-4000-8000-000000000002'))<>1 then raise exception 'Profile isolation failed';end if;
end$$;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000002',true);
update public.friend_requests set status='accepted',responded_at=now() where sender_id='aaaaaaaa-0000-4000-8000-000000000001' and recipient_id='aaaaaaaa-0000-4000-8000-000000000002';
do $$declare changed int;begin
 if not exists(select 1 from public.friend_requests where sender_id='aaaaaaaa-0000-4000-8000-000000000001' and status='accepted') then raise exception 'Accept friend failed';end if;
 update public.projects set title='Unauthorized edit' where user_id='aaaaaaaa-0000-4000-8000-000000000001';get diagnostics changed=row_count;if changed<>0 then raise exception 'Other student edited project';end if;
 if exists(select 1 from public.registrations where user_id='aaaaaaaa-0000-4000-8000-000000000001') then raise exception 'Registration isolation failed';end if;
end$$;
reset role;
select 'PASS: password marker, project creation, registration, friend request/acceptance, student isolation, admin queue restriction' as audit_result;
rollback;
