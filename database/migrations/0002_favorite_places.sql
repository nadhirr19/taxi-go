-- ==========================================================
-- Taxi Go — Migration 0002
-- Favorite places (customer-owned)
-- ==========================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'favorite_kind') then
    create type public.favorite_kind as enum ('home', 'work', 'family', 'custom');
  end if;
end$$;

create table if not exists public.favorite_places (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  kind        public.favorite_kind not null default 'custom',
  label       text not null,
  address     text,
  lat         double precision,
  lng         double precision,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists favorite_places_customer_idx
  on public.favorite_places (customer_id);

drop trigger if exists favorite_places_set_updated_at on public.favorite_places;
create trigger favorite_places_set_updated_at
  before update on public.favorite_places
  for each row execute function public.set_updated_at();

alter table public.favorite_places enable row level security;

drop policy if exists "favorites_select_own" on public.favorite_places;
create policy "favorites_select_own"
  on public.favorite_places for select
  using (auth.uid() = customer_id);

drop policy if exists "favorites_insert_own" on public.favorite_places;
create policy "favorites_insert_own"
  on public.favorite_places for insert
  with check (auth.uid() = customer_id);

drop policy if exists "favorites_update_own" on public.favorite_places;
create policy "favorites_update_own"
  on public.favorite_places for update
  using (auth.uid() = customer_id)
  with check (auth.uid() = customer_id);

drop policy if exists "favorites_delete_own" on public.favorite_places;
create policy "favorites_delete_own"
  on public.favorite_places for delete
  using (auth.uid() = customer_id);

grant select, insert, update, delete on public.favorite_places to authenticated;
