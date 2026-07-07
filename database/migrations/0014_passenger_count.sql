-- ==========================================================
-- Taxi Go — Migration 0014
-- Passenger count (1–4). Purely informational: it is stored on the ride and
-- shown to the driver and admin, but NEVER affects the fare. The fare is still
-- computed solely from distance/duration by quote_fare.
-- ==========================================================

alter table public.rides
  add column if not exists passenger_count int not null default 1
  check (passenger_count between 1 and 4);

-- Re-create request_ride to accept + store passenger_count (fare unchanged).
create or replace function public.request_ride(
  p_pickup_lat     double precision,
  p_pickup_lng     double precision,
  p_dest_lat       double precision,
  p_dest_lng       double precision,
  p_distance_km    numeric,
  p_duration_min   numeric,
  p_dest_label     text,
  p_passenger_count int default 1
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_customer uuid := auth.uid();
  v_quote record;
  v_ride uuid;
  v_pax int := least(greatest(coalesce(p_passenger_count, 1), 1), 4);
begin
  if v_customer is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from public.customers where id = v_customer) then
    raise exception 'not a customer';
  end if;

  -- Enforce the Kelibia service area on the server (cannot be bypassed).
  if not public.is_in_service_area(p_pickup_lat, p_pickup_lng)
     or not public.is_in_service_area(p_dest_lat, p_dest_lng) then
    raise exception 'outside service area';
  end if;

  if exists (
    select 1 from public.rides
    where customer_id = v_customer
      and status in ('searching', 'accepted', 'arrived', 'in_progress')
  ) then
    raise exception 'you already have an active ride';
  end if;

  -- Fare depends ONLY on distance/duration — passenger count does not change it.
  select price, night into v_quote from public.quote_fare(p_distance_km, p_duration_min);

  insert into public.rides (
    customer_id, fare, is_night, pickup_lat, pickup_lng, dest_lat, dest_lng,
    distance_km, duration_min, dest_label, passenger_count
  ) values (
    v_customer, v_quote.price, v_quote.night, p_pickup_lat, p_pickup_lng,
    p_dest_lat, p_dest_lng, p_distance_km, p_duration_min, p_dest_label, v_pax
  )
  returning id into v_ride;

  perform public.dispatch_ride(v_ride);
  return v_ride;
end;
$$;

grant execute on function public.request_ride(
  double precision, double precision, double precision, double precision,
  numeric, numeric, text, int
) to authenticated;

-- Admin listing of recent rides (admins already have rides SELECT via RLS).
create or replace function public.admin_recent_rides(p_limit int default 100)
returns table (
  id              uuid,
  status          public.ride_status,
  fare            numeric,
  distance_km     numeric,
  passenger_count int,
  dest_label      text,
  created_at      timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select r.id, r.status, r.fare, r.distance_km, r.passenger_count, r.dest_label, r.created_at
    from public.rides r
    order by r.created_at desc
    limit greatest(least(p_limit, 500), 1);
end;
$$;

grant execute on function public.admin_recent_rides(int) to authenticated;
