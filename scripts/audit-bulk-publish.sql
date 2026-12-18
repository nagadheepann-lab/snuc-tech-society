begin;
select set_config('request.jwt.claim.sub',(select id::text from public.profiles where role='admin' and admin_password_set_at is not null limit 1),true);
select set_config('request.jwt.claim.role','authenticated',true);
set local role authenticated;
insert into public.event_candidates(id,title,organizer,source_url,source_name,kind,deadline,status) values
('bbbbbbbb-0000-4000-8000-000000000001','Bulk Audit Conference 2099','Test','https://example.org/bulk-a','WikiCFP','conference','2099-01-10','pending'),
('bbbbbbbb-0000-4000-8000-000000000002','Bulk Audit Conference - 2099!','Test','https://example.org/bulk-a-duplicate','WikiCFP','conference','2099-01-10','pending'),
('bbbbbbbb-0000-4000-8000-000000000003','Bulk Audit Quiz 2099','Test','https://example.org/bulk-q','MyGov','quiz','2099-01-10','pending'),
('bbbbbbbb-0000-4000-8000-000000000004','Bulk Audit Expired 2000','Test','https://example.org/bulk-old','Test','fellowship','2000-01-10','pending'),
('bbbbbbbb-0000-4000-8000-000000000005','Bulk Audit Already Published 2099','Test','https://example.org/bulk-existing','Test','olympiad','2099-01-10','pending');
insert into public.events(title,organizer,source_url,kind,deadline,status) values('Bulk Audit Already Published 2099','Test','https://example.org/bulk-existing','olympiad','2099-01-10','published');
do $$declare result jsonb;ids uuid[]:=array['bbbbbbbb-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000002','bbbbbbbb-0000-4000-8000-000000000003','bbbbbbbb-0000-4000-8000-000000000004','bbbbbbbb-0000-4000-8000-000000000005']::uuid[];begin
 result:=public.publish_opportunity_candidates(ids);
 if (result->>'published')::int<>2 or (result->>'duplicates')::int<>2 or (result->>'expired')::int<>1 then raise exception 'Bulk publish counts incorrect: %',result;end if;
 result:=public.publish_opportunity_candidates(ids);
 if (result->>'published')::int<>0 or (result->>'expired')::int<>1 then raise exception 'Repeated publish was not idempotent: %',result;end if;
 if not exists(select 1 from public.event_candidates where id='bbbbbbbb-0000-4000-8000-000000000004' and status='pending') then raise exception 'Expired record unexpectedly published';end if;
end$$;
select set_config('request.jwt.claim.sub','cccccccc-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.publish_opportunity_candidates('{}'::uuid[]);raise exception 'Non-admin published';exception when raise_exception then if sqlerrm<>'Admin access required' then raise;end if;end;
end$$;
select 'PASS: bulk publishing, quiz type, within-batch duplicates, existing events, expired entries, retry and non-admin rejection' as audit_result;
rollback;
