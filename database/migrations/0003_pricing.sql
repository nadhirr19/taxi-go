-- ==========================================================
-- Taxi Go — Migration 0003
-- Fixed pricing: areas (zones), routes with day/night prices,
-- server-authoritative fare selection, price-change audit, admin RLS.
-- Prices are always read from the database — never hardcoded — and are
-- fully editable from the Admin Price Management screen.
-- ==========================================================

-- ----------------------------------------------------------
-- Admin check (used by RLS on write). SECURITY DEFINER so it can read
-- profiles regardless of the caller's own RLS context.
-- ----------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'super_admin')
  );
$$;

-- ----------------------------------------------------------
-- Day / night selection.
-- Version 1 serves Kelibia (Tunisia); pricing uses local wall-clock time.
-- Day  = 06:00–19:59, Night = 20:00–05:59 (Africa/Tunis).
-- ----------------------------------------------------------
create or replace function public.is_night(at timestamptz default now())
returns boolean
language sql
stable
as $$
  select extract(hour from (at at time zone 'Africa/Tunis'))::int
         not between 6 and 19;
$$;

-- ----------------------------------------------------------
-- areas (zones inside the city)
-- ----------------------------------------------------------
create table if not exists public.areas (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists areas_set_updated_at on public.areas;
create trigger areas_set_updated_at
  before update on public.areas
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------
-- routes (fixed price between two areas; symmetric lookup in the fare fn)
-- Prices in Tunisian dinar with millime precision (3 decimals).
-- ----------------------------------------------------------
create table if not exists public.routes (
  id           uuid primary key default gen_random_uuid(),
  from_area_id uuid not null references public.areas (id) on delete cascade,
  to_area_id   uuid not null references public.areas (id) on delete cascade,
  day_price    numeric(8,3) not null check (day_price   >= 0),
  night_price  numeric(8,3) not null check (night_price >= 0),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint routes_distinct_areas check (from_area_id <> to_area_id),
  constraint routes_unique_pair unique (from_area_id, to_area_id)
);

create index if not exists routes_from_idx on public.routes (from_area_id);
create index if not exists routes_to_idx on public.routes (to_area_id);

drop trigger if exists routes_set_updated_at on public.routes;
create trigger routes_set_updated_at
  before update on public.routes
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------
-- Price change audit
-- ----------------------------------------------------------
create table if not exists public.route_price_history (
  id              uuid primary key default gen_random_uuid(),
  route_id        uuid references public.routes (id) on delete cascade,
  old_day_price   numeric(8,3),
  new_day_price   numeric(8,3),
  old_night_price numeric(8,3),
  new_night_price numeric(8,3),
  changed_by      uuid,
  changed_at      timestamptz not null default now()
);

create index if not exists route_price_history_route_idx
  on public.route_price_history (route_id);

create or replace function public.log_route_price_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.day_price is distinct from old.day_price
     or new.night_price is distinct from old.night_price then
    insert into public.route_price_history (
      route_id, old_day_price, new_day_price,
      old_night_price, new_night_price, changed_by
    )
    values (
      new.id, old.day_price, new.day_price,
      old.night_price, new.night_price, auth.uid()
    );
  end if;
  return new;
end;
$$;

drop trigger if exists routes_price_audit on public.routes;
create trigger routes_price_audit
  after update on public.routes
  for each row execute function public.log_route_price_change();

-- ----------------------------------------------------------
-- Server-authoritative fare lookup. Matches the pair in either direction and
-- returns the correct price for the current server time. Clients display this;
-- they never compute the fare themselves.
-- ----------------------------------------------------------
create or replace function public.current_fare(p_from uuid, p_to uuid)
returns table (route_id uuid, price numeric, night boolean)
language sql
stable
as $$
  select r.id,
         case when public.is_night() then r.night_price else r.day_price end,
         public.is_night()
  from public.routes r
  where r.active
    and ((r.from_area_id = p_from and r.to_area_id = p_to)
      or (r.from_area_id = p_to and r.to_area_id = p_from))
  limit 1;
$$;

-- ----------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------
alter table public.areas               enable row level security;
alter table public.routes              enable row level security;
alter table public.route_price_history enable row level security;

-- Everyone (incl. guests) may read areas/routes to see options and prices.
drop policy if exists "areas_read_all" on public.areas;
create policy "areas_read_all" on public.areas for select using (true);

drop policy if exists "routes_read_all" on public.routes;
create policy "routes_read_all" on public.routes for select using (true);

-- Only admins may write areas/routes.
drop policy if exists "areas_admin_write" on public.areas;
create policy "areas_admin_write" on public.areas for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "routes_admin_write" on public.routes;
create policy "routes_admin_write" on public.routes for all
  using (public.is_admin()) with check (public.is_admin());

-- Price history: admins may read; rows are written by the audit trigger only.
drop policy if exists "price_history_admin_read" on public.route_price_history;
create policy "price_history_admin_read" on public.route_price_history for select
  using (public.is_admin());

-- ----------------------------------------------------------
-- Grants (RLS still governs rows)
-- ----------------------------------------------------------
grant select on public.areas  to anon, authenticated;
grant select on public.routes to anon, authenticated;
grant insert, update, delete on public.areas  to authenticated;
grant insert, update, delete on public.routes to authenticated;
grant select on public.route_price_history to authenticated;
grant execute on function public.is_night(timestamptz) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.current_fare(uuid, uuid) to anon, authenticated;

-- ----------------------------------------------------------
-- Seed: a starter set of Kelibia zones and fares (editable in Admin).
-- ----------------------------------------------------------
insert into public.areas (name) values
  ('وسط المدينة'),
  ('الشاطئ'),
  ('الميناء'),
  ('المستشفى'),
  ('سيدي يحيى')
on conflict do nothing;

-- Seed a few fares between the first areas if none exist yet.
do $$
declare
  centre uuid; plage uuid; port uuid; hopital uuid;
begin
  select id into centre  from public.areas where name = 'وسط المدينة' limit 1;
  select id into plage   from public.areas where name = 'الشاطئ' limit 1;
  select id into port    from public.areas where name = 'الميناء' limit 1;
  select id into hopital from public.areas where name = 'المستشفى' limit 1;

  if centre is not null and not exists (select 1 from public.routes) then
    insert into public.routes (from_area_id, to_area_id, day_price, night_price) values
      (centre, plage,   2.500, 3.500),
      (centre, port,    2.000, 3.000),
      (centre, hopital, 1.800, 2.800),
      (plage,  port,    3.000, 4.000);
  end if;
end$$;
