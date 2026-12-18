alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check check(kind in ('hackathon','conference','fellowship','olympiad','quiz','competition','workshop','event'));
alter table public.event_candidates drop constraint event_candidates_kind_check;
alter table public.event_candidates add constraint event_candidates_kind_check check(kind in ('hackathon','conference','fellowship','olympiad','quiz','competition','workshop','event'));

create function public.publish_opportunity_candidates(candidate_ids uuid[]) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare row public.event_candidates;published int:=0;duplicates int:=0;expired int:=0;changed int;total int;
begin
 if not public.is_admin() then raise exception 'Admin access required';end if;
 if candidate_ids is null or cardinality(candidate_ids)>500 then raise exception 'Select up to 500 opportunities per batch';end if;
 perform pg_advisory_xact_lock(778432901);
 total:=cardinality(array(select distinct unnest(candidate_ids)));
 for row in select * from public.event_candidates where id=any(candidate_ids) and status='pending' order by id for update loop
  if coalesce(row.deadline,row.ends_at,row.starts_at)<now() then expired:=expired+1;continue;end if;
  if exists(select 1 from public.events e where
    app_private.opportunity_url(e.source_url)=app_private.opportunity_url(row.source_url) or
    (length(app_private.opportunity_title(row.title))>=8 and app_private.opportunity_title(e.title)=app_private.opportunity_title(row.title) and abs(extract(epoch from(coalesce(e.starts_at,e.deadline)-coalesce(row.starts_at,row.deadline))))<=120*86400)) then
   duplicates:=duplicates+1;update public.event_candidates set status='added' where id=row.id;continue;
  end if;
  insert into public.events(title,organizer,source_url,source_name,summary,kind,deadline,starts_at,ends_at,mode,location,prize_amount,status)
  values(row.title,coalesce(nullif(row.organizer,''),'Organizer to verify'),row.source_url,row.source_name,row.summary,row.kind,row.deadline,row.starts_at,row.ends_at,row.mode,row.location,row.prize_amount,'published') on conflict(source_url) do nothing;
  get diagnostics changed=row_count;published:=published+changed;duplicates:=duplicates+(1-changed);
  update public.event_candidates set status='added' where id=row.id;
 end loop;
 return jsonb_build_object('published',published,'duplicates',duplicates,'expired',expired,'not_pending',total-published-duplicates-expired);
end;$$;
revoke all on function public.publish_opportunity_candidates(uuid[]) from public,anon;
grant execute on function public.publish_opportunity_candidates(uuid[]) to authenticated;
