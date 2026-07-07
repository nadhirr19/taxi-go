-- ==========================================================
-- Taxi Go — Migration 0023
-- Waiting Timer (Feature 5).
--
-- After the taxi arrives it can start a waiting timer. Free minutes are
-- configurable; beyond that the existing per_minute (waiting price/min) applies
-- and is added to the ride fare when waiting stops. A history row is kept for
-- admin. The live counter is derived client-side from waiting_started_at (which
-- flows through the existing rides realtime). Nothing existing is modified.
-- ==========================================================

alter table public.pricing_config add column if not exists waiting_free_minutes int not null default 5
  check (waiting_free_minutes >= 0);

alter table public.rides add column if not exists waiting_started_at timestamptz;
alter table public.rides add column if not exists waiting_fee numeric(8,3) not null default 0;

create table if not exists public.ride_waiting (
  id         uuid primary key default gen_random_uuid(),
  ride_id    uuid not null references public.rides(id) on delete cascade,
  started_at timestamptz not null,
  ended_at   timestamptz not null,
  minutes    numeric(8,2) not null,
  fee        numeric(8,3) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ride_waiting_ride_idx on public.ride_waiting (ride_id);

alter table public.ride_waiting enable row level security;
drop policy if exists "ride_waiting_participant" on public.ride_waiting;
create policy "ride_waiting_participant" on public.ride_waiting for select using (
  exists (select 1 from public.rides r where r.id = ride_id and (r.customer_id = auth.uid() or r.driver_id = auth.uid()))
);
drop policy if exists "ride_waiting_admin" on public.ride_waiting;
create policy "ride_waiting_admin" on public.ride_waiting for select using (public.is_admin());
grant select on public.ride_waiting to authenticated;

-- ---------- start ----------
create or replace function public.start_waiting(p_ride uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r public.rides;
begin
  select * into r from public.rides where id = p_ride for update;
  if r.id is null then raise exception 'ride not found'; end if;
  if r.driver_id is null or r.driver_id <> auth.uid() then raise exception 'not your ride'; end if;
  if r.status not in ('arrived','in_progress') then raise exception 'waiting only after arrival'; end if;
  if r.waiting_started_at is not null then return; end if;  -- already waiting
  update public.rides set waiting_started_at = now() where id = p_ride;
  perform public.notify(r.customer_id, 'waiting_started', 'التاكسي قاعد يستنّى', null, p_ride);
end; $$;
grant execute on function public.start_waiting(uuid) to authenticated;

-- ---------- stop (bills the waiting time) ----------
create or replace function public.stop_waiting(p_ride uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  r public.rides;
  cfg public.pricing_config;
  v_minutes numeric;
  v_billable numeric;
  v_fee numeric;
begin
  select * into r from public.rides where id = p_ride for update;
  if r.id is null then raise exception 'ride not found'; end if;
  if r.driver_id is null or r.driver_id <> auth.uid() then raise exception 'not your ride'; end if;
  if r.waiting_started_at is null then return 0; end if;

  select * into cfg from public.pricing_config where id = 1;
  v_minutes := extract(epoch from (now() - r.waiting_started_at)) / 60.0;
  v_billable := greatest(0, v_minutes - coalesce(cfg.waiting_free_minutes, 0));
  v_fee := round(v_billable * coalesce(cfg.per_minute, 0), 3);

  insert into public.ride_waiting (ride_id, started_at, ended_at, minutes, fee)
  values (p_ride, r.waiting_started_at, now(), round(v_minutes, 2), v_fee);

  update public.rides
     set fare = fare + v_fee, waiting_fee = waiting_fee + v_fee, waiting_started_at = null
   where id = p_ride;

  if v_fee > 0 then
    perform public.notify(r.customer_id, 'waiting_charges', 'رسوم انتظار', v_fee::text, p_ride);
  end if;
  return v_fee;
end; $$;
grant execute on function public.stop_waiting(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.ride_waiting;
  end if;
end $$;
