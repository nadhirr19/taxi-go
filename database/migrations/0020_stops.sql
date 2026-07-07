-- ==========================================================
-- Taxi Go — Migration 0020
-- Multiple Stops (Feature 2).
--
-- A ride can carry any number of ordered stops, each with optional waiting
-- minutes. The customer edits the whole list (add / remove / reorder) in one
-- call; the client passes the recomputed total distance + duration (travel +
-- waiting) and the server re-prices via the existing quote_fare() and writes it
-- back to rides. Driver + admin pick up changes through realtime. Existing
-- migrations, request_ride, quote_fare and cancel_ride are untouched.
-- ==========================================================

create table if not exists public.ride_stops (
  id              uuid primary key default gen_random_uuid(),
  ride_id         uuid not null references public.rides(id) on delete cascade,
  seq             int not null,
  lat             double precision not null,
  lng             double precision not null,
  label           text,
  waiting_minutes int not null default 0 check (waiting_minutes >= 0),
  created_at      timestamptz not null default now()
);
create index if not exists ride_stops_ride_idx on public.ride_stops (ride_id, seq);

alter table public.ride_stops enable row level security;
drop policy if exists "ride_stops_customer_read" on public.ride_stops;
create policy "ride_stops_customer_read" on public.ride_stops for select using (
  exists (select 1 from public.rides r where r.id = ride_id and r.customer_id = auth.uid())
);
drop policy if exists "ride_stops_driver_read" on public.ride_stops;
create policy "ride_stops_driver_read" on public.ride_stops for select using (
  exists (select 1 from public.rides r where r.id = ride_id and r.driver_id = auth.uid())
);
drop policy if exists "ride_stops_admin_read" on public.ride_stops;
create policy "ride_stops_admin_read" on public.ride_stops for select using (public.is_admin());
grant select on public.ride_stops to authenticated;

-- Replace the whole ordered stop list + re-price the ride.
create or replace function public.set_ride_stops(
  p_ride              uuid,
  p_stops             jsonb,
  p_total_distance_km numeric,
  p_total_duration_min numeric
)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  r public.rides;
  v_quote record;
  s jsonb;
  i int := 0;
begin
  select * into r from public.rides where id = p_ride for update;
  if r.id is null then raise exception 'ride not found'; end if;
  if r.customer_id <> v_uid then raise exception 'not your ride'; end if;
  if r.status not in ('accepted','arrived','in_progress') then
    raise exception 'stops can only change on an active ride';
  end if;

  -- Validate service area for every stop.
  for s in select * from jsonb_array_elements(coalesce(p_stops, '[]'::jsonb)) loop
    if not public.is_in_service_area((s->>'lat')::double precision, (s->>'lng')::double precision) then
      raise exception 'a stop is outside the service area';
    end if;
  end loop;

  delete from public.ride_stops where ride_id = p_ride;
  for s in select * from jsonb_array_elements(coalesce(p_stops, '[]'::jsonb)) loop
    insert into public.ride_stops (ride_id, seq, lat, lng, label, waiting_minutes)
    values (p_ride, i,
            (s->>'lat')::double precision, (s->>'lng')::double precision,
            s->>'label', coalesce((s->>'waiting')::int, 0));
    i := i + 1;
  end loop;

  select price into v_quote from public.quote_fare(p_total_distance_km, p_total_duration_min);
  update public.rides
     set distance_km = p_total_distance_km, duration_min = p_total_duration_min, fare = v_quote.price
   where id = p_ride;

  if r.driver_id is not null then
    perform public.notify(r.driver_id, 'stops_updated', 'الحريف بدّل المحطات', null, p_ride);
  end if;
  return v_quote.price;
end;
$$;
grant execute on function public.set_ride_stops(uuid, jsonb, numeric, numeric) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.ride_stops;
  end if;
end $$;
