begin;
select set_config('request.jwt.claim.sub',(select id::text from public.profiles where role='admin' and admin_password_set_at is not null limit 1),true);
select set_config('request.jwt.claim.role','authenticated',true);
set local role authenticated;
do $$declare payload jsonb;result jsonb;begin
 payload:='[{"title":"Audit Import Retry 2099","organizer":"Test Club","source_url":"https://example.org/audit-source-retry","source_name":"Devfolio","kind":"hackathon","deadline":"2099-01-10T12:00:00Z","starts_at":"2099-01-20T12:00:00Z"},{"title":"Audit Import Retry - 2099!","organizer":"Test Club","source_url":"https://brabble.ai/share/audit-source-retry","source_name":"Devfolio via Brabble","kind":"hackathon","deadline":"2099-01-10T12:00:00Z"}]'::jsonb;
 result:=public.import_opportunity_candidates(payload);
 if (result->>'added')::int<>1 or (result->>'duplicates')::int<>1 then raise exception 'Cross-source dedup failed: %',result;end if;
 result:=public.import_opportunity_candidates(payload);
 if (result->>'added')::int<>0 then raise exception 'Repeat import duplicated events';end if;
 update public.event_candidates set status='rejected' where source_url='https://example.org/audit-source-retry';
 result:=public.import_opportunity_candidates(payload);
 if exists(select 1 from public.event_candidates where source_url='https://example.org/audit-source-retry' and status='pending') then raise exception 'Dismissed event reappeared';end if;
 -- The same event name a year later is a separate edition.
 result:=public.import_opportunity_candidates('[{"title":"Audit Import Retry 2099","source_url":"https://example.org/audit-next-year","source_name":"Devfolio","kind":"hackathon","deadline":"2100-01-10T12:00:00Z"}]'::jsonb);
 if (result->>'added')::int<>1 then raise exception 'Distinct edition was lost';end if;
 insert into public.events(title,organizer,source_url,status,deadline) values('Audit Published Dedup 2099','Test','https://example.org/audit-published','published','2099-01-10T12:00:00Z');
 result:=public.import_opportunity_candidates('[{"title":"Audit Published Dedup 2099","source_url":"https://brabble.ai/share/audit-published","source_name":"Unstop via Brabble","kind":"hackathon","deadline":"2099-01-10T12:00:00Z"}]'::jsonb);
 if (result->>'added')::int<>0 then raise exception 'Published event was reimported';end if;
end$$;
reset role;
select 'PASS: batch dedup, repeated import, dismissed decisions, published events and distinct editions' as audit_result;
rollback;
