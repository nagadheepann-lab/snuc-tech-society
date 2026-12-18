-- Supabase's default function privileges include explicit anon/authenticated grants.
revoke all on function public.handle_new_user() from public,anon,authenticated;
revoke all on function public.is_staff() from public,anon;
revoke all on function public.is_admin() from public,anon;
