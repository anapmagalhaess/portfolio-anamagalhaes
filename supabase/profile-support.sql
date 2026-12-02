-- Apoio único por identidade anônima autenticada do Supabase.
create table if not exists public.profile_supports (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.profile_supports enable row level security;

revoke all on table public.profile_supports from anon, authenticated;
grant select (user_id), insert (user_id), delete on table public.profile_supports to authenticated;

drop policy if exists "Visitors can read their own support" on public.profile_supports;
create policy "Visitors can read their own support"
  on public.profile_supports
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Visitors can add their own support" on public.profile_supports;
create policy "Visitors can add their own support"
  on public.profile_supports
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Visitors can remove their own support" on public.profile_supports;
create policy "Visitors can remove their own support"
  on public.profile_supports
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.get_profile_support_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::bigint from public.profile_supports;
$$;

revoke all on function public.get_profile_support_count() from public, anon, authenticated;
grant execute on function public.get_profile_support_count() to anon, authenticated;
