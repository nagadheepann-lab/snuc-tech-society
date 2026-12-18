create table public.opportunity_tasks (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 title text not null check (length(trim(title)) between 1 and 180),
 due_at timestamptz not null,
 completed boolean not null default false,
 important boolean not null default false,
 source_kind text check(source_kind in ('registration','start')),
 created_at timestamptz not null default now(),
 unique(user_id,event_id,source_kind)
);
create index opportunity_tasks_owner_date on public.opportunity_tasks(user_id,due_at);
alter table public.opportunity_tasks enable row level security;
revoke all on public.opportunity_tasks from anon,authenticated;
grant select,delete on public.opportunity_tasks to authenticated;
grant insert(user_id,event_id,title,due_at,completed,important) on public.opportunity_tasks to authenticated;
grant update(title,due_at,completed,important) on public.opportunity_tasks to authenticated;
create policy tasks_owner_read on public.opportunity_tasks for select to authenticated using(user_id=(select auth.uid()));
create policy tasks_owner_insert on public.opportunity_tasks for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.events where id=event_id and status='published'));
create policy tasks_owner_update on public.opportunity_tasks for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy tasks_owner_delete on public.opportunity_tasks for delete to authenticated using(user_id=(select auth.uid()) and source_kind is null);
create function app_private.seed_opportunity_tasks() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.opportunity_tasks(user_id,event_id,title,due_at,source_kind)
 select new.user_id,e.id,'Registration deadline',e.deadline,'registration' from public.events e where e.id=new.event_id and e.deadline is not null
 on conflict(user_id,event_id,source_kind) do nothing;
 insert into public.opportunity_tasks(user_id,event_id,title,due_at,source_kind)
 select new.user_id,e.id,'Event starts',e.starts_at,'start' from public.events e where e.id=new.event_id and e.starts_at is not null
 on conflict(user_id,event_id,source_kind) do nothing;
 return new;
end;$$;
revoke all on function app_private.seed_opportunity_tasks() from public,anon,authenticated;
create trigger registration_task_seed after insert on public.registrations for each row execute function app_private.seed_opportunity_tasks();
insert into public.opportunity_tasks(user_id,event_id,title,due_at,source_kind)
select r.user_id,e.id,'Registration deadline',e.deadline,'registration' from public.registrations r join public.events e on e.id=r.event_id where e.deadline is not null
on conflict(user_id,event_id,source_kind) do nothing;
insert into public.opportunity_tasks(user_id,event_id,title,due_at,source_kind)
select r.user_id,e.id,'Event starts',e.starts_at,'start' from public.registrations r join public.events e on e.id=r.event_id where e.starts_at is not null
on conflict(user_id,event_id,source_kind) do nothing;
