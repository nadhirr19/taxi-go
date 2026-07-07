-- ==========================================================
-- Taxi Go — Migration 0021
-- Round Trip (Feature 3).
--
-- A ride can be a round trip: outbound → wait at destination → return to the
-- original pickup. The fare covers outbound + waiting + return. We add nullable
-- columns to rides (backward compatible: existing rides are one-way with
-- is_round_trip=false) and an RPC to enable it that re-prices via quote_fare.
-- Admin analytics can read is_round_trip. Existing logic is untouched.
-- ==========================================================

alter table public.rides add column if not exists is_round_trip boolean not null default false;
alter table public.rides add column if not exists round_trip_wait_minutes int not null default 0
  check (round_trip_wait_minutes >= 0);
alter table public.rides add column if not exists return_distance_km numeric(8,3);
alter table public.rides add column if not exists return_duration_min numeric(8,3);

-- Enable / update round trip on an active ride. The client passes the return-leg
-- distance/duration (destination → pickup) and the chosen waiting minutes.
create or replace function public.set_round_trip(
  p_ride                 uuid,
  p_enabled              boolean,
  p_wait_minutes         int,
  p_return_distance_km   numeric,
  p_return_duration_min  numeric
)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  r public.rides;
  v_total_dist numeric;
  v_total_dur numeric;
  v_price numeric;
begin
  select * into r from public.rides where id = p_ride for update;
  if r.id is null then raise exception 'ride not found'; end if;
  if r.customer_id <> v_uid then raise exception 'not your ride'; end if;
  if r.status not in ('searching','accepted','arrived','in_progress') then
    raise exception 'round trip can only change on an active ride';
  end if;

  if p_enabled then
    v_total_dist := coalesce(r.distance_km,0) + coalesce(p_return_distance_km,0);
    v_total_dur  := coalesce(r.duration_min,0) + coalesce(p_return_duration_min,0)
                    + greatest(coalesce(p_wait_minutes,0),0);
    select price into v_price from public.quote_fare(v_total_dist, v_total_dur);
    update public.rides set
      is_round_trip = true,
      round_trip_wait_minutes = greatest(coalesce(p_wait_minutes,0),0),
      return_distance_km = p_return_distance_km,
      return_duration_min = p_return_duration_min,
      fare = v_price
    where id = p_ride;
  else
    -- Disable: re-price the one-way leg only.
    select price into v_price from public.quote_fare(coalesce(r.distance_km,0), coalesce(r.duration_min,0));
    update public.rides set
      is_round_trip = false, round_trip_wait_minutes = 0,
      return_distance_km = null, return_duration_min = null,
      fare = v_price
    where id = p_ride;
  end if;

  if r.driver_id is not null then
    perform public.notify(r.driver_id, 'round_trip_updated',
      case when p_enabled then 'رحلة ذهاب وإياب' else 'رحلة ذهاب فقط' end, null, p_ride);
  end if;
  return v_price;
end;
$$;
grant execute on function public.set_round_trip(uuid, boolean, int, numeric, numeric) to authenticated;
