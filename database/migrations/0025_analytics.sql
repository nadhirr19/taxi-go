-- ==========================================================
-- Taxi Go — Migration 0025
-- Admin Analytics (Feature 7).
--
-- Read-only aggregation functions over existing tables. All admin-gated. No
-- schema of existing tables is changed. Reuses rides, ride_cancellations,
-- user_penalties, ride_stops, ride_destination_changes, ride_waiting, drivers,
-- customers, profiles.
-- ==========================================================

create or replace function public.admin_analytics(p_from timestamptz default (now() - interval '30 days'),
                                                  p_to   timestamptz default now())
returns table (
  rides_total        bigint,
  rides_completed    bigint,
  rides_cancelled    bigint,
  cancellation_rate  numeric,
  revenue            numeric,
  commission         numeric,
  avg_fare           numeric,
  avg_duration_min   numeric,
  avg_wait_min       numeric,
  round_trip_rides   bigint,
  stop_rides         bigint,
  dest_change_rides  bigint,
  warnings           bigint,
  suspensions        bigint,
  new_customers      bigint,
  active_drivers     bigint
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
  with r as (select * from public.rides where requested_at >= p_from and requested_at <= p_to)
  select
    (select count(*) from r),
    (select count(*) from r where status = 'completed'),
    (select count(*) from r where status = 'cancelled'),
    (select case when count(*) = 0 then 0
        else round(100.0 * count(*) filter (where status='cancelled') / count(*), 1) end from r),
    (select coalesce(sum(fare),0) from r where status='completed'),
    (select coalesce(sum(owner_commission),0) from r where status='completed'),
    (select coalesce(round(avg(fare),3),0) from r where status='completed'),
    (select coalesce(round(avg(duration_min),1),0) from r where status='completed'),
    (select coalesce(round(avg(minutes),1),0) from public.ride_waiting w
        where w.created_at >= p_from and w.created_at <= p_to),
    (select count(*) from r where is_round_trip),
    (select count(distinct ride_id) from public.ride_stops s
        where s.ride_id in (select id from r)),
    (select count(distinct ride_id) from public.ride_destination_changes d
        where d.status='accepted' and d.ride_id in (select id from r)),
    (select coalesce(sum(warning_count),0) from public.user_penalties),
    (select count(*) from public.user_penalties where penalty_type in ('suspended','admin_review','banned')),
    (select count(*) from public.customers c
        where c.created_at >= p_from and c.created_at <= p_to),
    (select count(distinct driver_id) from r where status='completed' and driver_id is not null);
end; $$;
grant execute on function public.admin_analytics(timestamptz, timestamptz) to authenticated;

-- Rides + revenue per day.
create or replace function public.admin_rides_by_day(p_from timestamptz default (now() - interval '30 days'),
                                                     p_to   timestamptz default now())
returns table (day date, rides bigint, revenue numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select date_trunc('day', requested_at)::date as day,
           count(*) as rides,
           coalesce(sum(fare) filter (where status='completed'),0) as revenue
    from public.rides
    where requested_at >= p_from and requested_at <= p_to
    group by 1 order by 1;
end; $$;
grant execute on function public.admin_rides_by_day(timestamptz, timestamptz) to authenticated;

-- Rides by hour of day (peak hours).
create or replace function public.admin_peak_hours(p_from timestamptz default (now() - interval '30 days'),
                                                   p_to   timestamptz default now())
returns table (hour int, rides bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select extract(hour from requested_at)::int as hour, count(*) as rides
    from public.rides
    where requested_at >= p_from and requested_at <= p_to
    group by 1 order by 1;
end; $$;
grant execute on function public.admin_peak_hours(timestamptz, timestamptz) to authenticated;

-- Top taxis by completed rides + earnings.
create or replace function public.admin_top_drivers(p_from timestamptz default (now() - interval '30 days'),
                                                    p_to   timestamptz default now(),
                                                    p_limit int default 10)
returns table (driver_id uuid, name text, rides bigint, earnings numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select r.driver_id, d.full_name, count(*) as rides,
           coalesce(sum(r.driver_earnings),0) as earnings
    from public.rides r
    left join public.drivers d on d.id = r.driver_id
    where r.status='completed' and r.driver_id is not null
      and r.completed_at >= p_from and r.completed_at <= p_to
    group by r.driver_id, d.full_name
    order by rides desc limit greatest(p_limit,1);
end; $$;
grant execute on function public.admin_top_drivers(timestamptz, timestamptz, int) to authenticated;

-- Top customers by completed rides.
create or replace function public.admin_top_customers(p_from timestamptz default (now() - interval '30 days'),
                                                      p_to   timestamptz default now(),
                                                      p_limit int default 10)
returns table (customer_id uuid, name text, rides bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select r.customer_id,
           trim(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) as name,
           count(*) as rides
    from public.rides r
    left join public.customers c on c.id = r.customer_id
    where r.status='completed'
      and r.completed_at >= p_from and r.completed_at <= p_to
    group by r.customer_id, c.first_name, c.last_name
    order by rides desc limit greatest(p_limit,1);
end; $$;
grant execute on function public.admin_top_customers(timestamptz, timestamptz, int) to authenticated;
