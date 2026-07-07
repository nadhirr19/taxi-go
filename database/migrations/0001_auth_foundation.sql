-- ==========================================================
-- Taxi Go — Migration 0001
-- Auth foundation: profiles, customers, signup trigger, RLS
-- Apply with the Supabase CLI:  supabase db push
-- (or paste into the SQL editor). Idempotent where practical.
-- ==========================================================

-- gen_random_uuid() lives in pgcrypto on older servers; safe to ensure.
create extension if not exists pgcrypto;

-- ----------------------------------------------------------
-- Enums
-- ----------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('customer', 'driver', 'admin', 'super_admin');
  end if;
  if not exists (select 1 from pg_type where typname = 'account_status') then
    create type public.account_status as enum ('active', 'pending', 'suspended', 'blocked');
  end if;
end$$;

-- ----------------------------------------------------------
-- updated_at helper
-- ----------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ----------------------------------------------------------
-- profiles  (1:1 with auth.users)
-- ----------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  role       public.user_role      not null default 'customer',
  phone      text,
  email      text,
  language   text                  not null default 'ar',
  status     public.account_status not null default 'active',
  created_at timestamptz           not null default now(),
  updated_at timestamptz           not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_phone_idx on public.profiles (phone);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------
-- customers  (1:1 with profiles)
-- ----------------------------------------------------------
create table if not exists public.customers (
  id                 uuid primary key references public.profiles (id) on delete cascade,
  first_name         text,
  last_name          text,
  avatar_url         text,
  reliability_score  smallint    not null default 100 check (reliability_score between 0 and 100),
  ride_count         integer     not null default 0 check (ride_count >= 0),
  cancellation_count integer     not null default 0 check (cancellation_count >= 0),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------
-- Signup handler: create a profile + customer row for every new auth user.
-- Runs as definer so it can write regardless of the caller's RLS context.
-- ----------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, phone, email)
  values (new.id, new.phone, new.email)
  on conflict (id) do nothing;

  insert into public.customers (id, first_name, last_name)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'first_name', ''),
    nullif(new.raw_user_meta_data ->> 'last_name', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------
-- Privilege guard: clients may never change their own role or status.
-- Only elevated (service_role) callers may. Prevents self-escalation
-- even though the row is otherwise self-updatable.
-- ----------------------------------------------------------
create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
as $$
begin
  -- PostgREST runs API calls as `authenticated`; the service key runs as
  -- `service_role`. Only the latter may change role or status.
  if current_user <> 'service_role'
     and (new.role is distinct from old.role
          or new.status is distinct from old.status) then
    raise exception 'not authorized to change role or status';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_privileged on public.profiles;
create trigger profiles_guard_privileged
  before update on public.profiles
  for each row execute function public.guard_profile_privileged_columns();

-- ----------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------
alter table public.profiles  enable row level security;
alter table public.customers enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "customers_select_own" on public.customers;
create policy "customers_select_own"
  on public.customers for select
  using (auth.uid() = id);

drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own"
  on public.customers for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------
-- Grants (RLS still governs row visibility)
-- ----------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles  to authenticated;
grant select, update on public.customers to authenticated;
