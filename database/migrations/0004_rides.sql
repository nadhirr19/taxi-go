-- ==========================================================
-- Taxi Go — Migration 0004
-- Drivers, rides, ride status history, GPS breadcrumbs, notifications,
-- and the server-authoritative ride lifecycle (request → accept → arrived →
-- start → complete / cancel). All state transitions run in SECURITY DEFINER
-- functions that verify identity, role, ownership and current status, so the
-- client is never trusted with prices or status changes.
-- ==========================================================

-- ----------------------------------------------------------
-- Enums
-- ----------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'driver_status') then
    create type public.driver_status as enum ('offline', 'online', 'busy', 'suspended');
  end if;
  if not exists (select 1 from pg_type where typname = 'driver_approval') then
    create type public.driver_approval as enum ('pending', 'approved', 'rejected');
  end if;
  if not exists (select 1 from pg_type where typname = 'ride_status') then
    create type public.ride_status as enum
      ('searching', 'accepted', 'arrived', 'in_progress', 'completed', 'cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'ride_actor') then
    create type public.ride_actor as enum ('customer', 'driver', 'system');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_status') then
    create type public.payment_status as enum ('pending', 'paid');
  end if;
end$$;

-- ----------------------------------------------------------
-- Role helper
-- ----------------------------------------------------------
create or replace function public.is_driver()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'driver');
$$;

-- ----------------------------------------------------------
-- drivers  (1:1 with profiles; created/approved by admin)
-- ----------------------------------------------------------
create sequence if not exists public.taxi_public_id_seq;

create table if not exists public.drivers (
  id                 uuid primary key references public.profiles (id) on delete cascade,
  public_id          text unique,
  full_name          text,
  national_id        text,
  license_number     text,
  insurance_ref      text,
  vehicle_type       text,
  vehicle_brand      text,
  vehicle_model      text,
  vehicle_color      text,
  plate_number       text,
  avatar_url         text,
  status             public.driver_status   not null default 'offline',
  approval           public.driver_approval not null default 'pending',
  reliability_score  smallint not null default 100 check (reliability_score between 0 and 100),
  rating_avg         numeric(3,2) not null default 5.00,
  acceptance_rate    smallint not null default 100,
  cancellation_rate  smallint not null default 0,
  current_lat        double precision,
  current_lng        double precision,
  location_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists drivers_status_idx on public.drivers (status);
create index if not exists drivers_approval_idx on public.drivers (approval);

drop trigger if exists drivers_set_updated_at on public.drivers;
create trigger drivers_set_updated_at
  before update on public.drivers
  for each row execute function public.set_updated_at();

-- Assign a public taxi id (TX-0001, …) on insert.
create or replace function public.assign_taxi_public_id()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.public_id is null then
    new.public_id := 'TX-' || lpad(nextval('public.taxi_public_id_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists drivers_assign_public_id on public.drivers;
create trigger drivers_assign_public_id
  before insert on public.drivers
  for each row execute function public.assign_taxi_public_id();

-- Drivers may not change their own approval; only admins/service may.
create or replace function public.guard_driver_approval()
returns trigger language plpgsql as $$
begin
  if current_user <> 'service_role'
     and not public.is_admin()
     and new.approval is distinct from old.approval then
    raise exception 'not authorized to change approval';
  end if;
  return new;
end;
$$;

drop trigger if exists drivers_guard_approval on public.drivers;
create trigger drivers_guard_approval
  before update on public.drivers
  for each row execute function public.guard_driver_approval();

-- ----------------------------------------------------------
-- rides
-- ----------------------------------------------------------
create table if not exists public.rides (
  id             uuid primary key default gen_random_uuid(),
  customer_id    uuid not null references public.customers (id) on delete cascade,
  driver_id      uuid references public.drivers (id) on delete set null,
  from_area_id   uuid references public.areas (id),
  to_area_id     uuid references public.areas (id),
  fare           numeric(8,3) not null,
  is_night       boolean not null default false,
  status         public.ride_status not null default 'searching',
  payment_method text not null default 'cash',
  payment_status public.payment_status not null default 'pending',
  pickup_lat     double precision,
  pickup_lng     double precision,
  dest_lat       double precision,
  dest_lng       double precision,
  cancelled_by   public.ride_actor,
  cancel_reason  text,
  rating         smallint check (rating between 1 and 5),
  requested_at   timestamptz not null default now(),
  accepted_at    timestamptz,
  arrived_at     timestamptz,
  started_at     timestamptz,
  completed_at   timestamptz,
  cancelled_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists rides_customer_idx on public.rides (customer_id);
create index if not exists rides_driver_idx on public.rides (driver_id);
create index if not exists rides_status_idx on public.rides (status);
create index if not exists rides_searching_idx on public.rides (status) where status = 'searching';

drop trigger if exists rides_set_updated_at on public.rides;
create trigger rides_set_updated_at
  before update on public.rides
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------
-- ride status history (append-only audit of transitions)
-- ----------------------------------------------------------
create table if not exists public.ride_status_history (
  id       uuid primary key default gen_random_uuid(),
  ride_id  uuid not null references public.rides (id) on delete cascade,
  status   public.ride_status not null,
  at       timestamptz not null default now()
);

create index if not exists ride_status_history_ride_idx on public.ride_status_history (ride_id);

create or replace function public.log_ride_status()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.ride_status_history (ride_id, status) values (new.id, new.status);
  end if;
  return new;
end;
$$;

drop trigger if exists rides_log_status on public.rides;
create trigger rides_log_status
  after insert or update on public.rides
  for each row execute function public.log_ride_status();

-- ----------------------------------------------------------
-- ride GPS breadcrumbs (driver path during a ride)
-- ----------------------------------------------------------
create table if not exists public.ride_locations (
  id      bigint generated always as identity primary key,
  ride_id uuid not null references public.rides (id) on delete cascade,
  lat     double precision not null,
  lng     double precision not null,
  at      timestamptz not null default now()
);

create index if not exists ride_locations_ride_idx on public.ride_locations (ride_id, at);

-- ----------------------------------------------------------
-- notifications
-- ----------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text,
  ride_id    uuid references public.rides (id) on delete cascade,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, read);

create or replace function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_ride uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, ride_id)
  values (p_user, p_type, p_title, p_body, p_ride);
$$;

-- ==========================================================
-- Ride lifecycle (all SECURITY DEFINER, all self-verifying)
-- ==========================================================

-- Request a ride. Server snapshots the fare via current_fare — the client
-- never supplies a price. Enforces one active ride per customer.
create or replace function public.request_ride(
  p_from uuid, p_to uuid, p_pickup_lat double precision, p_pickup_lng double precision
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_customer uuid := auth.uid();
  v_fare record;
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

  select * into v_fare from public.current_fare(p_from, p_to);
  if v_fare.route_id is null then raise exception 'no fixed price for this route'; end if;

  insert into public.rides (customer_id, from_area_id, to_area_id, fare, is_night,
                            pickup_lat, pickup_lng)
  values (v_customer, p_from, p_to, v_fare.price, v_fare.night, p_pickup_lat, p_pickup_lng)
  returning id into v_ride;

  return v_ride;
end;
$$;

-- Driver accepts. Row-locks the ride so only one driver can win.
create or replace function public.accept_ride(p_ride uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_driver uuid := auth.uid();
  v_status public.ride_status;
  v_customer uuid;
  v_public text;
begin
  if not exists (select 1 from public.drivers
                 where id = v_driver and approval = 'approved'
                   and status in ('online', 'busy')) then
    raise exception 'driver not eligible';
  end if;

  select status, customer_id into v_status, v_customer
  from public.rides where id = p_ride for update;

  if v_status is null then raise exception 'ride not found'; end if;
  if v_status <> 'searching' then raise exception 'ride no longer available'; end if;

  update public.rides
     set driver_id = v_driver, status = 'accepted', accepted_at = now()
   where id = p_ride;

  update public.drivers set status = 'busy' where id = v_driver;

  select public_id into v_public from public.drivers where id = v_driver;
  perform public.notify(v_customer, 'ride_accepted', 'تم قبول رحلتك',
                        'التاكسي ' || coalesce(v_public, '') || ' في الطريق', p_ride);
end;
$$;

-- Shared guard: current user owns this ride as its driver and it is in a given
-- status; returns the customer id for notifications.
create or replace function public._ride_driver_guard(p_ride uuid, p_expected public.ride_status)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_customer uuid; v_status public.ride_status;
begin
  select customer_id, status into v_customer, v_status
  from public.rides where id = p_ride and driver_id = auth.uid();
  if v_customer is null then raise exception 'ride not found for this driver'; end if;
  if v_status <> p_expected then raise exception 'invalid ride status'; end if;
  return v_customer;
end;
$$;

create or replace function public.driver_arrived(p_ride uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_customer uuid;
begin
  v_customer := public._ride_driver_guard(p_ride, 'accepted');
  update public.rides set status = 'arrived', arrived_at = now() where id = p_ride;
  perform public.notify(v_customer, 'driver_arrived', 'وصل السائق',
                        'التاكسي في نقطة الانطلاق', p_ride);
end;
$$;

create or replace function public.start_ride(p_ride uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_customer uuid;
begin
  v_customer := public._ride_driver_guard(p_ride, 'arrived');
  update public.rides set status = 'in_progress', started_at = now() where id = p_ride;
  perform public.notify(v_customer, 'ride_started', 'انطلقت الرحلة', null, p_ride);
end;
$$;

-- Complete ride + confirm cash received.
create or replace function public.complete_ride(p_ride uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_customer uuid;
begin
  v_customer := public._ride_driver_guard(p_ride, 'in_progress');
  update public.rides
     set status = 'completed', completed_at = now(), payment_status = 'paid'
   where id = p_ride;
  update public.drivers set status = 'online' where id = auth.uid();
  update public.customers set ride_count = ride_count + 1 where id = v_customer;
  perform public.notify(v_customer, 'ride_completed', 'اكتملت الرحلة', null, p_ride);
end;
$$;

-- Cancel by the customer or the assigned driver.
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

-- Driver presence + location
create or replace function public.set_driver_online(p_online boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.drivers where id = auth.uid() and approval = 'approved') then
    raise exception 'driver not approved';
  end if;
  update public.drivers
     set status = (case when p_online then 'online' else 'offline' end)::public.driver_status
   where id = auth.uid() and status <> 'busy';
end;
$$;

create or replace function public.set_driver_location(p_lat double precision, p_lng double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.drivers set current_lat = p_lat, current_lng = p_lng, location_at = now()
   where id = auth.uid();
end;
$$;

-- Public, privacy-safe driver info a customer may see for their ride.
create or replace function public.ride_driver_public(p_ride uuid)
returns table (public_id text, avatar_url text, vehicle_type text, vehicle_color text,
               rating_avg numeric, current_lat double precision, current_lng double precision)
language sql stable security definer set search_path = public as $$
  select d.public_id, d.avatar_url, d.vehicle_type, d.vehicle_color, d.rating_avg,
         d.current_lat, d.current_lng
  from public.rides r join public.drivers d on d.id = r.driver_id
  where r.id = p_ride and r.customer_id = auth.uid();
$$;

-- Rate a completed ride (customer only, once).
create or replace function public.rate_ride(p_ride uuid, p_rating smallint)
returns void language plpgsql security definer set search_path = public as $$
declare v_driver uuid;
begin
  if p_rating < 1 or p_rating > 5 then raise exception 'invalid rating'; end if;
  update public.rides set rating = p_rating
   where id = p_ride and customer_id = auth.uid() and status = 'completed' and rating is null
   returning driver_id into v_driver;
  if v_driver is null then raise exception 'cannot rate this ride'; end if;
  update public.drivers d
     set rating_avg = coalesce((
       select round(avg(rating)::numeric, 2) from public.rides
       where driver_id = v_driver and rating is not null), 5.00)
   where d.id = v_driver;
end;
$$;

-- ==========================================================
-- Row Level Security
-- ==========================================================
alter table public.drivers             enable row level security;
alter table public.rides               enable row level security;
alter table public.ride_status_history enable row level security;
alter table public.ride_locations      enable row level security;
alter table public.notifications       enable row level security;

-- drivers: own row + admin; customers never read personal data directly.
drop policy if exists "drivers_self" on public.drivers;
create policy "drivers_self" on public.drivers for select using (id = auth.uid());
drop policy if exists "drivers_self_update" on public.drivers;
create policy "drivers_self_update" on public.drivers for update
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "drivers_admin_all" on public.drivers;
create policy "drivers_admin_all" on public.drivers for all
  using (public.is_admin()) with check (public.is_admin());

-- rides: customer sees own; driver sees assigned + open searching rides; admin all.
drop policy if exists "rides_customer_select" on public.rides;
create policy "rides_customer_select" on public.rides for select using (customer_id = auth.uid());
drop policy if exists "rides_driver_select" on public.rides;
create policy "rides_driver_select" on public.rides for select
  using (driver_id = auth.uid()
         or (status = 'searching' and driver_id is null and public.is_driver()));
drop policy if exists "rides_admin_select" on public.rides;
create policy "rides_admin_select" on public.rides for select using (public.is_admin());

-- history / locations: visible if the parent ride is visible.
drop policy if exists "ride_history_select" on public.ride_status_history;
create policy "ride_history_select" on public.ride_status_history for select
  using (exists (select 1 from public.rides r where r.id = ride_id
                 and (r.customer_id = auth.uid() or r.driver_id = auth.uid() or public.is_admin())));
drop policy if exists "ride_locations_select" on public.ride_locations;
create policy "ride_locations_select" on public.ride_locations for select
  using (exists (select 1 from public.rides r where r.id = ride_id
                 and (r.customer_id = auth.uid() or r.driver_id = auth.uid() or public.is_admin())));
-- driver may append its own breadcrumbs during an assigned ride
drop policy if exists "ride_locations_driver_insert" on public.ride_locations;
create policy "ride_locations_driver_insert" on public.ride_locations for insert
  with check (exists (select 1 from public.rides r where r.id = ride_id and r.driver_id = auth.uid()));

-- notifications: own only
drop policy if exists "notifications_own" on public.notifications;
create policy "notifications_own" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "notifications_own_update" on public.notifications;
create policy "notifications_own_update" on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ==========================================================
-- Grants
-- ==========================================================
grant select on public.drivers to authenticated;
grant update on public.drivers to authenticated;
grant insert, update, delete on public.drivers to authenticated; -- RLS restricts to admin/self
grant select on public.rides to authenticated;
grant select on public.ride_status_history to authenticated;
grant select, insert on public.ride_locations to authenticated;
grant select, update on public.notifications to authenticated;

grant execute on function public.is_driver() to anon, authenticated;
grant execute on function public.request_ride(uuid, uuid, double precision, double precision) to authenticated;
grant execute on function public.accept_ride(uuid) to authenticated;
grant execute on function public.driver_arrived(uuid) to authenticated;
grant execute on function public.start_ride(uuid) to authenticated;
grant execute on function public.complete_ride(uuid) to authenticated;
grant execute on function public.cancel_ride(uuid, text) to authenticated;
grant execute on function public.set_driver_online(boolean) to authenticated;
grant execute on function public.set_driver_location(double precision, double precision) to authenticated;
grant execute on function public.ride_driver_public(uuid) to authenticated;
grant execute on function public.rate_ride(uuid, smallint) to authenticated;

-- Realtime: customer + driver apps subscribe to ride and notification changes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.rides;
    alter publication supabase_realtime add table public.notifications;
  end if;
exception when duplicate_object then null;
end$$;
