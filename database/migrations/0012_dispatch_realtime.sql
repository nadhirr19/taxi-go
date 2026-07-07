-- ==========================================================
-- Taxi Go — Migration 0012
-- Bolt/InDrive-style dispatch refinements on top of 0008:
--   * only offer rides to drivers currently INSIDE the service area
--   * expose the driver's name + plate to the assigned customer
--   * when an assigned driver cancels, return the ride to searching and
--     re-dispatch to the next nearest driver (excluding the one who cancelled)
-- ==========================================================

-- ----------------------------------------------------------
-- Dispatch: nearest eligible driver = approved + online + free + located
-- + INSIDE the Kelibia service area, and not yet offered this ride.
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

  select id into v_offer from public.ride_offers
   where ride_id = p_ride and status = 'pending' limit 1;
  if v_offer is not null then
    return v_offer;
  end if;

  select d.id,
         round(public.distance_km(v_pickup_lat, v_pickup_lng, d.current_lat, d.current_lng)::numeric, 3)
    into v_driver, v_dist
  from public.drivers d
  where d.approval = 'approved'
    and d.status = 'online'
    and d.current_lat is not null and d.current_lng is not null
    and public.is_in_service_area(d.current_lat, d.current_lng)
    and not exists (select 1 from public.ride_offers o where o.ride_id = p_ride and o.driver_id = d.id)
  order by public.distance_km(v_pickup_lat, v_pickup_lng, d.current_lat, d.current_lng)
  limit 1;

  if v_driver is null then
    return null;
  end if;

  insert into public.ride_offers (ride_id, driver_id, distance_km)
  values (p_ride, v_driver, v_dist)
  returning id into v_offer;

  perform public.notify(v_driver, 'ride_offer', 'طلب رحلة جديد', 'لديك طلب رحلة جديد', p_ride);
  return v_offer;
end;
$$;

-- ----------------------------------------------------------
-- Richer privacy-safe driver info for the assigned customer: adds the driver's
-- name and plate number so the ride screen matches Bolt/Uber.
-- ----------------------------------------------------------
drop function if exists public.ride_driver_public(uuid);

create function public.ride_driver_public(p_ride uuid)
returns table (
  public_id    text,
  full_name    text,
  plate_number text,
  avatar_url   text,
  vehicle_type text,
  vehicle_color text,
  rating_avg   numeric,
  current_lat  double precision,
  current_lng  double precision
)
language sql stable security definer set search_path = public as $$
  select d.public_id, d.full_name, d.plate_number, d.avatar_url, d.vehicle_type,
         d.vehicle_color, d.rating_avg, d.current_lat, d.current_lng
  from public.rides r join public.drivers d on d.id = r.driver_id
  where r.id = p_ride and r.customer_id = auth.uid();
$$;

grant execute on function public.ride_driver_public(uuid) to authenticated;

-- ----------------------------------------------------------
-- Cancellation: an assigned driver cancelling before the trip starts returns
-- the ride to the pool and re-dispatches to the next nearest driver. Customer
-- cancellations (and cancellations once the trip is in progress) end the ride.
-- ----------------------------------------------------------
create or replace function public.cancel_ride(p_ride uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_customer uuid; v_driver uuid; v_status public.ride_status; v_actor public.ride_actor;
begin
  select customer_id, driver_id, status into v_customer, v_driver, v_status
  from public.rides where id = p_ride for update;
  if v_customer is null then raise exception 'ride not found'; end if;
  if v_status in ('completed', 'cancelled') then raise exception 'ride already closed'; end if;

  if v_uid = v_customer then v_actor := 'customer';
  elsif v_uid = v_driver then v_actor := 'driver';
  else raise exception 'not authorized'; end if;

  -- Driver backs out before the trip starts → re-offer to the next driver.
  if v_actor = 'driver' and v_status in ('accepted', 'arrived') then
    update public.ride_offers set status = 'cancelled'
      where ride_id = p_ride and driver_id = v_driver and status = 'accepted';
    update public.drivers set status = 'online' where id = v_driver and status = 'busy';
    update public.rides
       set status = 'searching', driver_id = null, accepted_at = null, arrived_at = null
     where id = p_ride;
    perform public.notify(v_customer, 'driver_cancelled', 'يبحث عن سائق آخر',
                          'اعتذر السائق، نبحث لك عن سائق آخر', p_ride);
    perform public.dispatch_ride(p_ride);
    return;
  end if;

  update public.rides
     set status = 'cancelled', cancelled_at = now(),
         cancelled_by = v_actor, cancel_reason = p_reason
   where id = p_ride;

  if v_driver is not null then
    update public.drivers set status = 'online' where id = v_driver and status = 'busy';
    perform public.notify(
      case when v_actor = 'customer' then v_driver else v_customer end,
      'ride_cancelled', 'أُلغيت الرحلة', p_reason, p_ride);
  end if;
end;
$$;

grant execute on function public.cancel_ride(uuid, text) to authenticated;
