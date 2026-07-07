-- ==========================================================
-- Taxi Go — Migration 0013
-- Driver shift management (Bolt/Uber style). A driver starts a shift to go
-- online and receive requests, and ends it to go offline. Each shift is
-- recorded with its duration, completed rides and earnings. Adds a 'break'
-- driver status. Ending a shift is blocked while a ride is in progress.
-- ==========================================================

-- Add the 'break' presence state (safe if it already exists).
alter type public.driver_status add value if not exists 'break';

-- ----------------------------------------------------------
-- driver_shifts
-- ----------------------------------------------------------
create table if not exists public.driver_shifts (
  id              uuid primary key default gen_random_uuid(),
  driver_id       uuid not null references public.drivers (id) on delete cascade,
  start_time      timestamptz not null default now(),
  end_time        timestamptz,
  total_hours     numeric(6,2),
  rides_completed int not null default 0,
  earnings        numeric(10,3) not null default 0,
  created_at      timestamptz not null default now()
);

create index if not exists driver_shifts_driver_idx on public.driver_shifts (driver_id, start_time desc);
create unique index if not exists driver_shifts_one_open_idx
  on public.driver_shifts (driver_id) where end_time is null;

alter table public.driver_shifts enable row level security;

drop policy if exists "driver_shifts_own" on public.driver_shifts;
create policy "driver_shifts_own" on public.driver_shifts for select
  using (driver_id = auth.uid() or public.is_admin());

grant select on public.driver_shifts to authenticated;

-- ----------------------------------------------------------
-- Start a shift: go online + open a shift row (reusing an open one if present).
-- ----------------------------------------------------------
create or replace function public.start_shift()
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_shift uuid;
begin
  if not exists (select 1 from public.drivers where id = v_uid and approval = 'approved') then
    raise exception 'driver not approved';
  end if;

  select id into v_shift from public.driver_shifts
   where driver_id = v_uid and end_time is null limit 1;
  if v_shift is null then
    insert into public.driver_shifts (driver_id) values (v_uid) returning id into v_shift;
  end if;

  update public.drivers set status = 'online' where id = v_uid and status <> 'busy';
  return v_shift;
end;
$$;

-- ----------------------------------------------------------
-- End a shift: blocked while on a ride. Closes the shift and records
-- duration, completed rides and earnings for the shift window.
-- ----------------------------------------------------------
create or replace function public.end_shift()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_shift public.driver_shifts;
  v_rides int;
  v_earn numeric;
begin
  if exists (
    select 1 from public.rides
    where driver_id = v_uid and status in ('accepted', 'arrived', 'in_progress')
  ) then
    raise exception 'finish your current ride before ending the shift';
  end if;

  select * into v_shift from public.driver_shifts
   where driver_id = v_uid and end_time is null order by start_time desc limit 1;

  if v_shift.id is not null then
    select count(*), coalesce(sum(fare), 0) into v_rides, v_earn
    from public.rides
    where driver_id = v_uid and status = 'completed' and completed_at >= v_shift.start_time;

    update public.driver_shifts
       set end_time = now(),
           total_hours = round((extract(epoch from (now() - start_time)) / 3600.0)::numeric, 2),
           rides_completed = v_rides,
           earnings = v_earn
     where id = v_shift.id;
  end if;

  update public.drivers set status = 'offline' where id = v_uid and status <> 'busy';
end;
$$;

-- ----------------------------------------------------------
-- Toggle break (pauses/resumes receiving requests). Not allowed during a ride.
-- ----------------------------------------------------------
create or replace function public.set_break(p_on boolean)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if (select status from public.drivers where id = auth.uid()) = 'busy' then
    raise exception 'cannot change break during a ride';
  end if;
  if not exists (select 1 from public.driver_shifts where driver_id = auth.uid() and end_time is null) then
    raise exception 'no active shift';
  end if;
  update public.drivers
     set status = (case when p_on then 'break' else 'online' end)::public.driver_status
   where id = auth.uid() and status <> 'busy';
end;
$$;

grant execute on function public.start_shift() to authenticated;
grant execute on function public.end_shift() to authenticated;
grant execute on function public.set_break(boolean) to authenticated;

-- ----------------------------------------------------------
-- Admin view of drivers currently on shift.
-- ----------------------------------------------------------
create or replace function public.admin_driver_shifts()
returns table (
  driver_id      uuid,
  public_id      text,
  full_name      text,
  status         public.driver_status,
  shift_start    timestamptz,
  duration_hours numeric,
  current_lat    double precision,
  current_lng    double precision,
  rides_today    bigint,
  earnings_today numeric
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select d.id, d.public_id, d.full_name, d.status, s.start_time,
           round((extract(epoch from (now() - s.start_time)) / 3600.0)::numeric, 2),
           d.current_lat, d.current_lng,
           (select count(*) from public.rides r
             where r.driver_id = d.id and r.status = 'completed'
               and r.completed_at >= date_trunc('day', now())),
           (select coalesce(sum(r.fare), 0) from public.rides r
             where r.driver_id = d.id and r.status = 'completed'
               and r.completed_at >= date_trunc('day', now()))
    from public.driver_shifts s
    join public.drivers d on d.id = s.driver_id
    where s.end_time is null
    order by s.start_time;
end;
$$;

grant execute on function public.admin_driver_shifts() to authenticated;
