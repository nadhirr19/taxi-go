-- ==========================================================
-- Taxi Go — Migration 0011
-- Restrict the service to the Kelibia area on the backend so the boundary can't
-- be bypassed via the API or hand-crafted coordinates. `is_in_service_area`
-- ray-casts the same polygon used by the client (src/config/serviceArea.ts);
-- `request_ride` rejects any pickup or destination outside it.
--
-- NOTE: keep this polygon identical to src/config/serviceArea.ts. To use an
-- official boundary, replace the xs/ys arrays with your GeoJSON ring
-- (longitudes in xs, latitudes in ys, same order).
-- ==========================================================

create or replace function public.is_in_service_area(p_lat double precision, p_lng double precision)
returns boolean
language plpgsql immutable set search_path = public
as $$
declare
  xs double precision[] := array[11.060,11.095,11.120,11.132,11.124,11.100,11.070,11.055]; -- lng
  ys double precision[] := array[36.880,36.886,36.875,36.852,36.834,36.820,36.821,36.845]; -- lat
  n int := array_length(xs, 1);
  inside boolean := false;
  i int;
  j int;
begin
  if p_lat is null or p_lng is null then
    return false;
  end if;
  j := n;
  for i in 1..n loop
    if ((ys[i] > p_lat) <> (ys[j] > p_lat))
       and (p_lng < (xs[j] - xs[i]) * (p_lat - ys[i]) / (ys[j] - ys[i]) + xs[i]) then
      inside := not inside;
    end if;
    j := i;
  end loop;
  return inside;
end;
$$;

grant execute on function public.is_in_service_area(double precision, double precision)
  to anon, authenticated;

-- Re-create request_ride with a service-area guard on pickup AND destination.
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

  select price, night into v_quote from public.quote_fare(p_distance_km, p_duration_min);

  insert into public.rides (
    customer_id, fare, is_night, pickup_lat, pickup_lng, dest_lat, dest_lng,
    distance_km, duration_min, dest_label
  ) values (
    v_customer, v_quote.price, v_quote.night, p_pickup_lat, p_pickup_lng,
    p_dest_lat, p_dest_lng, p_distance_km, p_duration_min, p_dest_label
  )
  returning id into v_ride;

  perform public.dispatch_ride(v_ride);
  return v_ride;
end;
$$;

grant execute on function public.request_ride(
  double precision, double precision, double precision, double precision,
  numeric, numeric, text
) to authenticated;
