begin;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
('aaaaaaaa-0000-4000-8000-000000000011','audittasks1@snuchennai.edu.in',now(),'{}'),
('aaaaaaaa-0000-4000-8000-000000000012','audittasks2@snuchennai.edu.in',now(),'{}');
insert into public.events(id,title,organizer,kind,source_url,status,deadline,starts_at) values('aaaaaaaa-0000-4000-8000-000000000013','Task audit','Audit','hackathon','https://example.com/task-audit','published',now()+interval '10 days',now()+interval '12 days');
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000011',true);
insert into public.registrations(user_id,event_id,status) values('aaaaaaaa-0000-4000-8000-000000000011','aaaaaaaa-0000-4000-8000-000000000013','applied');
insert into public.opportunity_tasks(user_id,event_id,title,due_at) values
('aaaaaaaa-0000-4000-8000-000000000011','aaaaaaaa-0000-4000-8000-000000000013','Submit round one',now()+interval '11 days'),
('aaaaaaaa-0000-4000-8000-000000000011','aaaaaaaa-0000-4000-8000-000000000013','Final submission',now()+interval '14 days');
update public.opportunity_tasks set important=true where title='Submit round one';
update public.opportunity_tasks set completed=true where title='Final submission';
do $$begin
 if (select count(*) from public.opportunity_tasks where event_id='aaaaaaaa-0000-4000-8000-000000000013')<>4 then raise exception 'Default/custom task creation failed';end if;
 if not exists(select 1 from public.opportunity_tasks where title='Submit round one' and important) then raise exception 'Important flag failed';end if;
 if not exists(select 1 from public.opportunity_tasks where title='Final submission' and completed) then raise exception 'Done flag failed';end if;
end$$;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000012',true);
do $$declare changed int;begin
 if exists(select 1 from public.opportunity_tasks where event_id='aaaaaaaa-0000-4000-8000-000000000013') then raise exception 'Other student can read tasks';end if;
 update public.opportunity_tasks set completed=true where event_id='aaaaaaaa-0000-4000-8000-000000000013';get diagnostics changed=row_count;if changed<>0 then raise exception 'Other student can edit tasks';end if;
end$$;
select 'PASS: default dates, multiple submission milestones, done and important persistence, student task isolation' as audit_result;
rollback;
