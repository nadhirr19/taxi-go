-- ==========================================================
-- Taxi Go — Migration 0019
-- Destination Change (Feature 1).
--
-- The customer proposes a new destination on an active ride. The taxi approves
-- or rejects in realtime. On approval the ride's destination + distance +
-- duration + fare are recomputed via the existing quote_fare() and written back
-- to rides, so live map, recovery, commission-at-completion and admin all pick
-- up the new values through the EXISTING rides realtime — nothing else changes.
-- Every request is logged here (history). Max 2 accepted changes per ride.
-- Existing migrations, cancel_ride, request_ride and quote_fare are untouched.
-- ==========================================================

create table if not exists public.ride_destination_changes (
  id              uuid primary key default gen_random_uuid(),
  ride_id         uuid not null references public.rides(id) on delete cascade,
  requested_by    uuid not null,
  old_dest_lat    double precision,
  old_dest_lng    double precision,
  old_dest_label  text,
  old_distance_km numeric(8,3),
  old_duration_min numeric(8,3),
  old_fare        numeric(8,3),
  new_dest_lat    double precision not null,
  new_dest_lng    double precision not null,
  new_dest_label  text,
  new_distance_km numeric(8,3),
  new_duration_min numeric(8,3),
  new_fare        numeric(8,3),
  status          text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz
);
create index if not exists rdc_ride_idx on public.ride_destination_changes (ride_id, status);

alter table public.ride_destination_changes enable row level security;

-- Customer sees their own; the assigned taxi sees changes for its ride; admin sees all.
drop policy if exists "rdc_customer_read" on public.ride_destination_changes;
create policy "rdc_customer_read" on public.ride_destination_changes
  for select using (requested_by = auth.uid());
drop policy if exists "rdc_driver_read" on public.ride_destination_changes;
create policy "rdc_driver_read" on public.ride_destination_changes
  for select using (
    exists (select 1 from public.rides r where r.id = ride_id and r.driver_id = auth.uid())
  );
drop policy if exists "rdc_admin_read" on public.ride_destination_changes;
create policy "rdc_admin_read" on public.ride_destination_changes
  for select using (public.is_admin());
grant select on public.ride_destination_changes to authenticated;

-- ---------- customer proposes a new destination ----------
create or replace function public.request_destination_change(
  p_ride         uuid,
  p_dest_lat     double precision,
  p_dest_lng     double precision,
  p_dest_label   text,
  p_distance_km  numeric,
  p_duration_min numeric
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  r public.rides;
  v_quote record;
  v_accepted int;
  v_id uuid;
begin
  select * into r from public.rides where id = p_ride for update;
  if r.id is null then raise exception 'ride not found'; end if;
  if r.customer_id <> v_uid then raise exception 'not your ride'; end if;
  if r.status not in ('accepted','arrived','in_progress') then
    raise exception 'destination can only change on an active ride';
  end if;
  if not public.is_in_service_area(p_dest_lat, p_dest_lng) then
    raise exception 'outside service area';
  end if;

  select count(*) into v_accepted from public.ride_destination_changes
    where ride_id = p_ride and status = 'accepted';
  if v_accepted >= 2 then raise exception 'maximum two destination changes per ride'; end if;

  if exists (select 1 from public.ride_destination_changes where ride_id = p_ride and status = 'pending') then
    raise exception 'a destination change is already pending';
  end if;

  select price, night into v_quote from public.quote_fare(p_distance_km, p_duration_min);

  insert into public.ride_destination_changes (
    ride_id, requested_by,
    old_dest_lat, old_dest_lng, old_dest_label, old_distance_km, old_duration_min, old_fare,
    new_dest_lat, new_dest_lng, new_dest_label, new_distance_km, new_duration_min, new_fare
  ) values (
    p_ride, v_uid,
    r.dest_lat, r.dest_lng, r.dest_label, r.distance_km, r.duration_min, r.fare,
    p_dest_lat, p_dest_lng, p_dest_label, p_distance_km, p_duration_min, v_quote.price
  ) returning id into v_id;

  if r.driver_id is not null then
    perform public.notify(r.driver_id, 'destination_change_requested',
      'الحريف بدّل الوجهة', p_dest_label, p_ride);
  end if;
  return v_id;
end;
$$;
grant execute on function public.request_destination_change(uuid, double precision, double precision, text, numeric, numeric)
  to authenticated;

-- ---------- taxi accepts / rejects ----------
create or replace function public.respond_destination_change(p_change uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  c public.ride_destination_changes;
  r public.rides;
begin
  select * into c from public.ride_destination_changes where id = p_change for update;
  if c.id is null then raise exception 'change not found'; end if;
  if c.status <> 'pending' then raise exception 'change already resolved'; end if;

  select * into r from public.rides where id = c.ride_id;
  if r.driver_id is null or r.driver_id <> auth.uid() then raise exception 'not your ride'; end if;

  if p_accept then
    update public.rides set
      dest_lat = c.new_dest_lat, dest_lng = c.new_dest_lng, dest_label = c.new_dest_label,
      distance_km = c.new_distance_km, duration_min = c.new_duration_min, fare = c.new_fare
    where id = c.ride_id;
    update public.ride_destination_changes set status = 'accepted', resolved_at = now() where id = p_change;
    perform public.notify(c.requested_by, 'destination_change_accepted',
      'تقبلت الوجهة الجديدة', c.new_dest_label, c.ride_id);
  else
    update public.ride_destination_changes set status = 'rejected', resolved_at = now() where id = p_change;
    perform public.notify(c.requested_by, 'destination_change_rejected',
      'تردّت الوجهة الجديدة', c.old_dest_label, c.ride_id);
  end if;
end;
$$;
grant execute on function public.respond_destination_change(uuid, boolean) to authenticated;

-- ---------- realtime: reuse the existing publication ----------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.ride_destination_changes;
  end if;
end $$;
