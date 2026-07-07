-- ==========================================================
-- Taxi Go — Migration 0005
-- Distance-based pricing. Replaces the fixed zone-pair fare with a configurable
-- formula (base + per-km + per-minute, night multiplier, minimum fare) that the
-- admin controls. The fare is still computed server-side: the client sends the
-- route distance/duration from Google Directions, and the server applies the
-- authoritative pricing formula from `pricing_config`.
-- ==========================================================

-- ----------------------------------------------------------
-- pricing_config — a single editable row (id is pinned to 1)
-- ----------------------------------------------------------
create table if not exists public.pricing_config (
  id               smallint primary key default 1 check (id = 1),
  base_fare        numeric(8,3) not null default 0.800 check (base_fare >= 0),
  per_km           numeric(8,3) not null default 0.550 check (per_km >= 0),
  per_minute       numeric(8,3) not null default 0.100 check (per_minute >= 0),
  min_fare         numeric(8,3) not null default 1.500 check (min_fare >= 0),
  night_multiplier numeric(4,2) not null default 1.30  check (night_multiplier >= 1),
  updated_at       timestamptz not null default now()
);

insert into public.pricing_config (id) values (1) on conflict (id) do nothing;

drop trigger if exists pricing_config_set_updated_at on public.pricing_config;
create trigger pricing_config_set_updated_at
  before update on public.pricing_config
  for each row execute function public.set_updated_at();

alter table public.pricing_config enable row level security;

drop policy if exists "pricing_config_read_all" on public.pricing_config;
create policy "pricing_config_read_all" on public.pricing_config for select using (true);

drop policy if exists "pricing_config_admin_write" on public.pricing_config;
create policy "pricing_config_admin_write" on public.pricing_config for all
  using (public.is_admin()) with check (public.is_admin());

grant select on public.pricing_config to anon, authenticated;
grant insert, update on public.pricing_config to authenticated; -- RLS limits to admin

-- ----------------------------------------------------------
-- quote_fare — server-authoritative price for a distance/time at a given moment
-- ----------------------------------------------------------
create or replace function public.quote_fare(
  p_distance_km numeric, p_duration_min numeric, p_at timestamptz default now()
)
returns table (price numeric, night boolean)
language plpgsql stable set search_path = public
as $$
declare
  c public.pricing_config;
  amount numeric;
  v_night boolean;
begin
  select * into c from public.pricing_config where id = 1;
  v_night := public.is_night(p_at);
  amount := c.base_fare
          + c.per_km * greatest(coalesce(p_distance_km, 0), 0)
          + c.per_minute * greatest(coalesce(p_duration_min, 0), 0);
  if v_night then
    amount := amount * c.night_multiplier;
  end if;
  amount := greatest(amount, c.min_fare);
  price := round(amount, 3);
  night := v_night;
  return next;
end;
$$;

grant execute on function public.quote_fare(numeric, numeric, timestamptz) to anon, authenticated;

-- ----------------------------------------------------------
-- rides: carry the route measurements and a human-readable destination
-- ----------------------------------------------------------
alter table public.rides add column if not exists distance_km  numeric(8,3);
alter table public.rides add column if not exists duration_min numeric(8,2);
alter table public.rides add column if not exists dest_label   text;

-- ----------------------------------------------------------
-- request_ride by coordinates (replaces the zone-pair version)
-- ----------------------------------------------------------
drop function if exists public.request_ride(uuid, uuid, double precision, double precision);

create or replace function public.request_ride(
  p_pickup_lat  double precision,
  p_pickup_lng  double precision,
  p_dest_lat    double precision,
  p_dest_lng    double precision,
  p_distance_km numeric,
  p_duration_min numeric,
  p_dest_label  text
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_customer uuid := auth.uid();
  v_quote record;
  v_ride uuid;
begin
  if v_customer is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from public.customers where id = v_customer) then
    raise exception 'not a customer';
  end if;
  if exists (
    select 1 from public.rides
    where customer_id = v_customer
      and status in ('searching', 'accepted', 'arrived', 'in_progress')
  ) then
    raise exception 'you already have an active ride';
  end if;

  select price, night into v_quote from public.quote_fare(p_distance_km, p_duration_min);

  insert into public.rides (
    customer_id, fare, is_night, pickup_lat, pickup_lng, dest_lat, dest_lng,
    distance_km, duration_min, dest_label
  ) values (
    v_customer, v_quote.price, v_quote.night, p_pickup_lat, p_pickup_lng,
    p_dest_lat, p_dest_lng, p_distance_km, p_duration_min, p_dest_label
  )
  returning id into v_ride;

  return v_ride;
end;
$$;

grant execute on function public.request_ride(
  double precision, double precision, double precision, double precision,
  numeric, numeric, text
) to authenticated;
