-- ==========================================================
-- Taxi Go — Migration 0022
-- Trip Planner / Scheduled Rides (Feature 4).
--
-- A customer schedules a ride for a future time. A due-dispatch function turns
-- each due schedule into a real ride (reusing quote_fare + dispatch_ride, the
-- same path request_ride uses) and a reminder function notifies before start.
-- Both are meant to run on a schedule (Supabase pg_cron); a guarded cron setup
-- is included. Existing migrations and the live ride flow are untouched.
-- ==========================================================

create table if not exists public.scheduled_rides (
  id              uuid primary key default gen_random_uuid(),
  customer_id     uuid not null references public.profiles(id) on delete cascade,
  pickup_lat      double precision not null,
  pickup_lng      double precision not null,
  pickup_label    text,
  dest_lat        double precision not null,
  dest_lng        double precision not null,
  dest_label      text,
  distance_km     numeric(8,3),
  duration_min    numeric(8,3),
  passenger_count int not null default 1 check (passenger_count between 1 and 4),
  is_round_trip   boolean not null default false,
  scheduled_at    timestamptz not null,
  status          text not null default 'scheduled' check (status in ('scheduled','dispatched','cancelled')),
  ride_id         uuid references public.rides(id) on delete set null,
  reminder_sent   boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists scheduled_rides_due_idx on public.scheduled_rides (status, scheduled_at);
create index if not exists scheduled_rides_customer_idx on public.scheduled_rides (customer_id, scheduled_at);

drop trigger if exists scheduled_rides_set_updated_at on public.scheduled_rides;
create trigger scheduled_rides_set_updated_at
  before update on public.scheduled_rides
  for each row execute function public.set_updated_at();

alter table public.scheduled_rides enable row level security;
drop policy if exists "scheduled_self" on public.scheduled_rides;
create policy "scheduled_self" on public.scheduled_rides
  for select using (customer_id = auth.uid());
drop policy if exists "scheduled_admin" on public.scheduled_rides;
create policy "scheduled_admin" on public.scheduled_rides
  for select using (public.is_admin());
grant select on public.scheduled_rides to authenticated;

-- ---------- create ----------
create or replace function public.create_scheduled_ride(
  p_pickup_lat double precision, p_pickup_lng double precision, p_pickup_label text,
  p_dest_lat double precision, p_dest_lng double precision, p_dest_label text,
  p_distance_km numeric, p_duration_min numeric,
  p_passenger_count int, p_is_round_trip boolean, p_scheduled_at timestamptz
)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from public.customers where id = v_uid) then raise exception 'not a customer'; end if;
  if p_scheduled_at <= now() then raise exception 'scheduled time must be in the future'; end if;
  if not public.is_in_service_area(p_pickup_lat,p_pickup_lng) or not public.is_in_service_area(p_dest_lat,p_dest_lng) then
    raise exception 'outside service area';
  end if;
  insert into public.scheduled_rides (
    customer_id, pickup_lat, pickup_lng, pickup_label, dest_lat, dest_lng, dest_label,
    distance_km, duration_min, passenger_count, is_round_trip, scheduled_at
  ) values (
    v_uid, p_pickup_lat, p_pickup_lng, p_pickup_label, p_dest_lat, p_dest_lng, p_dest_label,
    p_distance_km, p_duration_min, least(greatest(coalesce(p_passenger_count,1),1),4),
    coalesce(p_is_round_trip,false), p_scheduled_at
  ) returning id into v_id;
  return v_id;
end; $$;
grant execute on function public.create_scheduled_ride(double precision,double precision,text,double precision,double precision,text,numeric,numeric,int,boolean,timestamptz) to authenticated;

-- ---------- update ----------
create or replace function public.update_scheduled_ride(
  p_id uuid, p_scheduled_at timestamptz,
  p_dest_lat double precision, p_dest_lng double precision, p_dest_label text,
  p_distance_km numeric, p_duration_min numeric,
  p_passenger_count int, p_is_round_trip boolean
)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); s public.scheduled_rides;
begin
  select * into s from public.scheduled_rides where id = p_id for update;
  if s.id is null then raise exception 'schedule not found'; end if;
  if s.customer_id <> v_uid then raise exception 'not your schedule'; end if;
  if s.status <> 'scheduled' then raise exception 'schedule already processed'; end if;
  if p_scheduled_at <= now() then raise exception 'scheduled time must be in the future'; end if;
  if not public.is_in_service_area(p_dest_lat,p_dest_lng) then raise exception 'outside service area'; end if;
  update public.scheduled_rides set
    scheduled_at = p_scheduled_at, dest_lat = p_dest_lat, dest_lng = p_dest_lng, dest_label = p_dest_label,
    distance_km = p_distance_km, duration_min = p_duration_min,
    passenger_count = least(greatest(coalesce(p_passenger_count,1),1),4),
    is_round_trip = coalesce(p_is_round_trip,false), reminder_sent = false
  where id = p_id;
end; $$;
grant execute on function public.update_scheduled_ride(uuid,timestamptz,double precision,double precision,text,numeric,numeric,int,boolean) to authenticated;

-- ---------- cancel ----------
create or replace function public.cancel_scheduled_ride(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); s public.scheduled_rides;
begin
  select * into s from public.scheduled_rides where id = p_id for update;
  if s.id is null then raise exception 'schedule not found'; end if;
  if s.customer_id <> v_uid and not public.is_admin() then raise exception 'not your schedule'; end if;
  if s.status <> 'scheduled' then raise exception 'schedule already processed'; end if;
  update public.scheduled_rides set status = 'cancelled' where id = p_id;
end; $$;
grant execute on function public.cancel_scheduled_ride(uuid) to authenticated;

-- ---------- due dispatch (cron/service) ----------
create or replace function public.dispatch_due_scheduled_rides()
returns int language plpgsql security definer set search_path = public as $$
declare s public.scheduled_rides; v_quote record; v_ride uuid; v_count int := 0;
begin
  for s in
    select * from public.scheduled_rides
    where status = 'scheduled' and scheduled_at <= now()
    order by scheduled_at asc for update skip locked
  loop
    begin
      select price, night into v_quote from public.quote_fare(s.distance_km, s.duration_min);
      insert into public.rides (
        customer_id, fare, is_night, pickup_lat, pickup_lng, dest_lat, dest_lng,
        distance_km, duration_min, dest_label, passenger_count, is_round_trip
      ) values (
        s.customer_id, v_quote.price, v_quote.night, s.pickup_lat, s.pickup_lng, s.dest_lat, s.dest_lng,
        s.distance_km, s.duration_min, s.dest_label, s.passenger_count, s.is_round_trip
      ) returning id into v_ride;
      perform public.dispatch_ride(v_ride);
      update public.scheduled_rides set status = 'dispatched', ride_id = v_ride where id = s.id;
      perform public.notify(s.customer_id, 'scheduled_dispatched', 'انطلقت رحلتك المبرمجة', s.dest_label, v_ride);
      v_count := v_count + 1;
    exception when others then
      -- e.g. customer suspended or already has an active ride: skip, keep scheduled
      continue;
    end;
  end loop;
  return v_count;
end; $$;
grant execute on function public.dispatch_due_scheduled_rides() to service_role;

-- ---------- reminders (cron/service) ----------
create or replace function public.mark_scheduled_reminders(p_within_minutes int default 30)
returns int language plpgsql security definer set search_path = public as $$
declare s public.scheduled_rides; v_count int := 0;
begin
  for s in
    select * from public.scheduled_rides
    where status = 'scheduled' and reminder_sent = false
      and scheduled_at <= now() + make_interval(mins => greatest(p_within_minutes,1))
      and scheduled_at > now()
    for update skip locked
  loop
    perform public.notify(s.customer_id, 'scheduled_reminder', 'تذكير برحلتك المبرمجة', s.dest_label, null);
    update public.scheduled_rides set reminder_sent = true where id = s.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end; $$;
grant execute on function public.mark_scheduled_reminders(int) to service_role;

-- ---------- realtime ----------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.scheduled_rides;
  end if;
end $$;

-- ---------- optional automation via pg_cron (no-op if extension absent) ----------
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('taxigo-dispatch-scheduled', '* * * * *', 'select public.dispatch_due_scheduled_rides();');
    perform cron.schedule('taxigo-scheduled-reminders', '* * * * *', 'select public.mark_scheduled_reminders(30);');
  end if;
end $$;
