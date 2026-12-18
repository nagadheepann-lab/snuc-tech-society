-- The workspace opens only after sign-in; keep its data scoped to authenticated members.
revoke select on public.events, public.projects, public.achievements from anon;

drop policy events_public_read on public.events;
create policy events_member_read on public.events for select to authenticated using (status = 'published');

drop policy projects_published_read on public.projects;
create policy projects_member_read on public.projects for select to authenticated using (published);

drop policy achievements_public_read on public.achievements;
create policy achievements_member_read on public.achievements for select to authenticated using (true);
