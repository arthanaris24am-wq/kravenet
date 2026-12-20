-- KRAVE NET — Admin role allowlist & RLS policies for Supabase
-- Prerequisites:
--   1. Run supabase/schema.sql first.
--   2. Create your admin user in:
--      Supabase Dashboard -> Authentication -> Users -> Add user -> Create new user
--   3. Replace the email in the INSERT at the bottom if yours is different, then run this script.

-- 1. Admin allowlist table (clients cannot write to this table)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

revoke all on table public.admin_users from anon, authenticated;
grant select on table public.admin_users to authenticated;

drop policy if exists "Admins can read own admin row" on public.admin_users;
create policy "Admins can read own admin row"
  on public.admin_users
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- 2. Helper function to check whether the signed-in user is an admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 3. Grant admins SELECT / UPDATE / DELETE on public.project_requests
--    (Public/anon INSERT-only policy from schema.sql remains untouched.)
grant select, update, delete on table public.project_requests to authenticated;

drop policy if exists "Admins can view project requests" on public.project_requests;
create policy "Admins can view project requests"
  on public.project_requests
  for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists "Admins can update project requests" on public.project_requests;
create policy "Admins can update project requests"
  on public.project_requests
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins can delete project requests" on public.project_requests;
create policy "Admins can delete project requests"
  on public.project_requests
  for delete
  to authenticated
  using ((select public.is_admin()));

-- 4. Register your admin account (password stays in Supabase Auth, never in SQL)
insert into public.admin_users (user_id, email)
select id, email
from auth.users
where lower(email) = lower('arthanaris24am@srishakthi.ac.in')
on conflict (user_id) do nothing;

-- 5. Verify (should return your admin row)
select user_id, email, created_at
from public.admin_users;
