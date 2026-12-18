drop policy events_read on public.events;
create policy events_public_read on public.events for select to anon,authenticated using (status='published');
create policy events_admin_read on public.events for select to authenticated using (public.is_admin());
drop policy projects_public_read on public.projects;
create policy projects_published_read on public.projects for select to anon,authenticated using (published);
create policy projects_owner_read on public.projects for select to authenticated using (user_id=(select auth.uid()) or public.is_admin());
