alter table public.event_candidates add column starts_at timestamptz;
alter table public.event_candidates add column ends_at timestamptz;
alter table public.event_candidates add column duplicate_of uuid references public.event_candidates(id);
grant usage on schema app_private to service_role;

create function app_private.opportunity_title(value text) returns text language sql immutable set search_path='' as $$
 select regexp_replace(replace(lower(coalesce(value,'')),'&','and'),'[^a-z0-9]','','g');
$$;
revoke all on function app_private.opportunity_title(text) from public,anon;
grant execute on function app_private.opportunity_title(text) to authenticated,service_role;
create function app_private.opportunity_url(value text) returns text language sql immutable set search_path='' as $$
 select rtrim(regexp_replace(regexp_replace(split_part(coalesce(value,''),'#',1),'([?&])(utm_[^=&#]+|fbclid|gclid|ref)=[^&#]*','\1','gi'),'[?&]+$',''),'/');
$$;
revoke all on function app_private.opportunity_url(text) from public,anon;
grant execute on function app_private.opportunity_url(text) to authenticated,service_role;

-- Retain the decisions and source history; hide redundant pending entries.
do $$declare row public.event_candidates;keeper uuid;begin
 for row in select * from public.event_candidates where status='pending' order by created_at,id loop
   if exists(select 1 from public.events e where
     app_private.opportunity_url(e.source_url)=app_private.opportunity_url(row.source_url) or
     (length(app_private.opportunity_title(row.title))>=8 and app_private.opportunity_title(e.title)=app_private.opportunity_title(row.title) and abs(extract(epoch from(coalesce(e.starts_at,e.deadline)-coalesce(row.starts_at,row.deadline))))<=120*86400)) then
     update public.event_candidates set status='added' where id=row.id;continue;
   end if;
   select c.id into keeper from public.event_candidates c where c.id<>row.id and c.duplicate_of is null and
   (app_private.opportunity_url(c.source_url)=app_private.opportunity_url(row.source_url) or
   (length(app_private.opportunity_title(row.title))>=8 and app_private.opportunity_title(c.title)=app_private.opportunity_title(row.title) and abs(extract(epoch from(coalesce(c.starts_at,c.deadline)-coalesce(row.starts_at,row.deadline))))<=120*86400))
   and (c.status in ('added','rejected') or (c.created_at,c.id)<(row.created_at,row.id))
   order by case c.status when 'added' then 0 when 'rejected' then 1 else 2 end,c.created_at,c.id limit 1;
   if keeper is not null then update public.event_candidates set status='rejected',duplicate_of=keeper where id=row.id;end if;
 end loop;
end$$;

create function public.import_opportunity_candidates(items jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare row record;added int:=0;duplicates int:=0;changed int;existing public.event_candidates;
begin
 if coalesce(auth.role(),'')<>'service_role' and not public.is_admin() then raise exception 'Admin access required';end if;
 if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>500 then raise exception 'Invalid import batch';end if;
 perform pg_advisory_xact_lock(778432901);
 for row in select * from jsonb_to_recordset(items) as x(title text,organizer text,source_url text,source_name text,summary text,kind text,deadline timestamptz,starts_at timestamptz,ends_at timestamptz,mode text,location text,prize_amount numeric) loop
  if row.title is null or row.source_url !~ '^https?://' or row.source_name is null then continue;end if;
  select c.* into existing from public.event_candidates c where
    app_private.opportunity_url(c.source_url)=app_private.opportunity_url(row.source_url) or
    (length(app_private.opportunity_title(row.title))>=8 and app_private.opportunity_title(c.title)=app_private.opportunity_title(row.title) and abs(extract(epoch from(coalesce(c.starts_at,c.deadline)-coalesce(row.starts_at,row.deadline))))<=120*86400)
  order by (c.source_url=row.source_url) desc,(c.duplicate_of is null) desc,c.created_at limit 1;
  if existing.id is not null then
   if existing.status='pending' and row.source_name in ('Devfolio','Major League Hacking') then
    update public.event_candidates set organizer=coalesce(row.organizer,organizer),summary=coalesce(row.summary,summary),source_url=row.source_url,source_name=row.source_name,deadline=coalesce(row.deadline,deadline),starts_at=coalesce(row.starts_at,starts_at),ends_at=coalesce(row.ends_at,ends_at),mode=coalesce(row.mode,mode),location=coalesce(row.location,location),prize_amount=coalesce(row.prize_amount,prize_amount) where id=existing.id;
   end if;
   duplicates:=duplicates+1;continue;
  end if;
  if exists(select 1 from public.events e where
    app_private.opportunity_url(e.source_url)=app_private.opportunity_url(row.source_url) or
    (length(app_private.opportunity_title(row.title))>=8 and app_private.opportunity_title(e.title)=app_private.opportunity_title(row.title) and abs(extract(epoch from(coalesce(e.starts_at,e.deadline)-coalesce(row.starts_at,row.deadline))))<=120*86400)) then
    duplicates:=duplicates+1;continue;
  end if;
  insert into public.event_candidates(title,organizer,source_url,source_name,summary,kind,deadline,starts_at,ends_at,mode,location,prize_amount,status)
  values(left(row.title,200),left(row.organizer,200),row.source_url,row.source_name,row.summary,row.kind,row.deadline,row.starts_at,row.ends_at,row.mode,row.location,row.prize_amount,'pending') on conflict(source_url) do nothing;
  get diagnostics changed=row_count;added:=added+changed;duplicates:=duplicates+(1-changed);
 end loop;
 return jsonb_build_object('added',added,'duplicates',duplicates);
end;$$;
revoke all on function public.import_opportunity_candidates(jsonb) from public,anon;
grant execute on function public.import_opportunity_candidates(jsonb) to authenticated,service_role;
