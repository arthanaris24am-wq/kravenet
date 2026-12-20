-- KRAVE NET — Supabase schema for the project registration form
-- Run this entire script once in: Supabase Dashboard -> SQL Editor -> New Query -> Run

create extension if not exists pgcrypto;

create table if not exists public.project_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  -- Public fields submitted by src/components/RegisterForm.jsx
  full_name text not null,
  phone text not null,
  email text not null,
  company text,
  services text[] not null,
  budget text not null default 'not-sure',
  contact_method text not null default 'WhatsApp',
  details text not null,

  -- Internal studio tracking fields (not writable by public/anon users)
  status text not null default 'new',
  source text not null default 'website-register-form',
  notes text,

  -- Validation constraints matching RegisterForm.jsx
  constraint project_requests_name_len
    check (char_length(trim(full_name)) >= 2 and char_length(full_name) <= 120),
  constraint project_requests_phone_digits
    check (
      char_length(regexp_replace(phone, '\D', '', 'g')) >= 7
      and char_length(phone) <= 32
    ),
  constraint project_requests_email_fmt
    check (
      email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
      and char_length(email) <= 160
    ),
  constraint project_requests_company_len
    check (company is null or char_length(company) <= 160),
  constraint project_requests_services_valid
    check (
      cardinality(services) >= 1
      and services <@ array[
        'Web Pages',
        'Software Solution',
        'Billing Softwares',
        'E-Commerce Websites',
        'Android or IOS Applications'
      ]::text[]
    ),
  constraint project_requests_budget_valid
    check (budget in ('not-sure', 'small', 'medium', 'large')),
  constraint project_requests_contact_valid
    check (contact_method in ('WhatsApp', 'Email', 'Call')),
  constraint project_requests_details_len
    check (char_length(trim(details)) >= 10 and char_length(details) <= 4000),
  constraint project_requests_status_valid
    check (status in ('new', 'contacted', 'in-progress', 'closed', 'spam'))
);

-- Indexes for fast sorting & filtering in Supabase Table Editor
create index if not exists idx_project_requests_created_at
  on public.project_requests (created_at desc);

create index if not exists idx_project_requests_status_created
  on public.project_requests (status, created_at desc);

-- Row Level Security: public visitors can ONLY insert new enquiries.
-- Nobody on the public web can read, edit, or delete submitted leads.
-- View/manage submissions privately inside Supabase Dashboard -> Table Editor.
alter table public.project_requests enable row level security;

revoke all on table public.project_requests from anon, authenticated;

grant insert (
  full_name,
  phone,
  email,
  company,
  services,
  budget,
  contact_method,
  details
) on table public.project_requests to anon;

drop policy if exists "Allow public project request inserts" on public.project_requests;

create policy "Allow public project request inserts"
  on public.project_requests
  for insert
  to anon
  with check (
    status = 'new'
    and source = 'website-register-form'
    and notes is null
  );

-- Optional: if you later add an admin login using Supabase Auth, replace the UUID
-- below with your own auth.users id to allow reading/updating from an admin app.
--
-- grant select, update, delete on table public.project_requests to authenticated;
-- create policy "Admin manage project requests"
--   on public.project_requests
--   for all
--   to authenticated
--   using ((select auth.uid()) = '00000000-0000-0000-0000-000000000000'::uuid)
--   with check ((select auth.uid()) = '00000000-0000-0000-0000-000000000000'::uuid);
