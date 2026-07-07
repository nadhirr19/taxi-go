-- ==========================================================
-- Taxi Go — Migration 0008
-- Automatic nearest-driver dispatch. When a ride is requested it is offered to
-- the nearest eligible driver (approved + online + not busy + has GPS). If that
-- driver rejects or the offer times out, it advances to the next nearest driver
-- automatically, until one accepts or none remain.
-- ==========================================================

-- Great-circle distance in km (no PostGIS dependency).
create or replace function public.distance_km(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
)
returns double precision language sql immutable as $$
  select 6371 * acos(least(1, greatest(-1,
    sin(radians(lat1)) * sin(radians(lat2)) +
    cos(radians(lat1)) * cos(radians(lat2)) * cos(radians(lng2 - lng1))
  )));
$$;

-- ----------------------------------------------------------
-- ride_offers — one dispatch offer per (ride, driver)
-- ----------------------------------------------------------
create table if not exists public.ride_offers (
  id           uuid primary key default gen_random_uuid(),
  ride_id      uuid not null references public.rides (id) on delete cascade,
  driver_id    uuid not null references public.drivers (id) on delete cascade,
  status       text not null default 'pending'
               check (status in ('pending','accepted','rejected','expired','cancelled')),
  distance_km  numeric(8,3),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  constraint ride_offers_unique unique (ride_id, driver_id)
);

create index if not exists ride_offers_driver_pending_idx
  on public.ride_offers (driver_id) where status = 'pending';
create index if not exists ride_offers_ride_idx on public.ride_offers (ride_id, status);

alter table public.ride_offers enable row level security;

-- Driver sees their own offers; customer sees offers for their ride; admin all.
drop policy if exists "ride_offers_driver" on public.ride_offers;
create policy "ride_offers_driver" on public.ride_offers for select
  using (driver_id = auth.uid());
drop policy if exists "ride_offers_customer" on public.ride_offers;
create policy "ride_offers_customer" on public.ride_offers for select
  using (exists (select 1 from public.rides r where r.id = ride_id and r.customer_id = auth.uid()));
drop policy if exists "ride_offers_admin" on public.ride_offers;
create policy "ride_offers_admin" on public.ride_offers for select using (public.is_admin());

grant select on public.ride_offers to authenticated;

-- ----------------------------------------------------------
-- Offer the ride to the nearest eligible driver not yet offered. Returns the
-- new offer id, or NULL when no eligible driver remains.
-- ----------------------------------------------------------
create or replace function public.dispatch_ride(p_ride uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_pickup_lat double precision;
  v_pickup_lng double precision;
  v_status public.ride_status;
  v_driver uuid;
  v_dist numeric;
  v_offer uuid;
begin
  select status, pickup_lat, pickup_lng into v_status, v_pickup_lat, v_pickup_lng
  from public.rides where id = p_ride;
  if v_status is null or v_status <> 'searching' then
    return null;
  end if;

  -- If an offer is already pending, keep waiting on it.
  select id into v_offer from public.ride_offers
   where ride_id = p_ride and status = 'pending' limit 1;
  if v_offer is not null then
    return v_offer;
  end if;

  -- Nearest approved + online + free driver with a known location, not yet offered.
  select d.id,
         round(public.distance_km(v_pickup_lat, v_pickup_lng, d.current_lat, d.current_lng)::numeric, 3)
    into v_driver, v_dist
  from public.drivers d
  where d.approval = 'approved'
    and d.status = 'online'
    and d.current_lat is not null and d.current_lng is not null
    and not exists (select 1 from public.ride_offers o where o.ride_id = p_ride and o.driver_id = d.id)
  order by public.distance_km(v_pickup_lat, v_pickup_lng, d.current_lat, d.current_lng)
  limit 1;

  if v_driver is null then
    return null; -- no drivers available right now
  end if;

  insert into public.ride_offers (ride_id, driver_id, distance_km)
  values (p_ride, v_driver, v_dist)
  returning id into v_offer;

  perform public.notify(v_driver, 'ride_offer', 'طلب رحلة جديد', 'لديك طلب رحلة جديد', p_ride);
  return v_offer;
end;
$$;

-- ----------------------------------------------------------
-- Driver responds to an offer. Accept assigns the ride; reject advances to the
-- next nearest driver.
-- ----------------------------------------------------------
create or replace function public.respond_ride_offer(p_offer uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_ride uuid;
  v_driver uuid;
  v_ostatus text;
  v_rstatus public.ride_status;
begin
  select ride_id, driver_id, status into v_ride, v_driver, v_ostatus
  from public.ride_offers where id = p_offer for update;

  if v_ride is null then raise exception 'offer not found'; end if;
  if v_driver <> auth.uid() then raise exception 'not your offer'; end if;
  if v_ostatus <> 'pending' then raise exception 'offer already handled'; end if;

  if p_accept then
    select status into v_rstatus from public.rides where id = v_ride for update;
    if v_rstatus <> 'searching' then
      update public.ride_offers set status = 'expired', responded_at = now() where id = p_offer;
      raise exception 'ride no longer available';
    end if;

    perform public.accept_ride(v_ride); -- assigns driver, sets busy, notifies customer
    update public.ride_offers set status = 'accepted', responded_at = now() where id = p_offer;
    update public.ride_offers set status = 'cancelled'
      where ride_id = v_ride and status = 'pending' and id <> p_offer;
  else
    update public.ride_offers set status = 'rejected', responded_at = now() where id = p_offer;
    perform public.dispatch_ride(v_ride); -- advance to next nearest driver
  end if;
end;
$$;

-- ----------------------------------------------------------
-- Expire a stale pending offer and advance. Callable by the ride's customer
-- (client watchdog) or an admin — this is what drives the response timeout
-- without a background scheduler. Returns the next offer id, or NULL.
-- ----------------------------------------------------------
create or replace function public.advance_dispatch(p_ride uuid, p_timeout_seconds int default 20)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_customer uuid;
  v_offer uuid;
  v_created timestamptz;
begin
  select customer_id into v_customer from public.rides where id = p_ride;
  if v_customer is null then raise exception 'ride not found'; end if;
  if v_customer <> auth.uid() and not public.is_admin() then
    raise exception 'not authorized';
  end if;

  select id, created_at into v_offer, v_created
  from public.ride_offers where ride_id = p_ride and status = 'pending' limit 1;

  if v_offer is not null then
    if now() - v_created >= make_interval(secs => p_timeout_seconds) then
      update public.ride_offers set status = 'expired', responded_at = now() where id = v_offer;
      return public.dispatch_ride(p_ride);
    end if;
    return v_offer; -- still within timeout
  end if;

  -- No pending offer (e.g. first call or after a rejection) → try to dispatch.
  return public.dispatch_ride(p_ride);
end;
$$;

grant execute on function public.distance_km(double precision, double precision, double precision, double precision) to authenticated;
grant execute on function public.dispatch_ride(uuid) to authenticated;
grant execute on function public.respond_ride_offer(uuid, boolean) to authenticated;
grant execute on function public.advance_dispatch(uuid, int) to authenticated;

-- Dispatch the first offer automatically when a ride is requested.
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

  perform public.dispatch_ride(v_ride); -- offer to the nearest available driver
  return v_ride;
end;
$$;

grant execute on function public.request_ride(
  double precision, double precision, double precision, double precision,
  numeric, numeric, text
) to authenticated;

-- Realtime for offers (driver + customer apps subscribe).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.ride_offers;
  end if;
exception when duplicate_object then null;
end$$;
