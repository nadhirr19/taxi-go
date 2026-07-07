-- ==========================================================
-- Taxi Go — Migration 0015
-- Owner commission. The platform owner earns a commission on every completed
-- ride, configured as a fixed amount (DT) or a percentage (%). The commission
-- and the driver's net earnings are computed AT COMPLETION and stored on the
-- ride, so they never change afterwards even if the config is edited later.
-- ==========================================================

-- ----------------------------------------------------------
-- commission_config — a single editable row (id pinned to 1)
-- ----------------------------------------------------------
create table if not exists public.commission_config (
  id         smallint primary key default 1 check (id = 1),
  type       text not null default 'fixed' check (type in ('fixed', 'percent')),
  value      numeric(8,3) not null default 1.000 check (value >= 0),
  updated_at timestamptz not null default now()
);
insert into public.commission_config (id) values (1) on conflict (id) do nothing;

drop trigger if exists commission_config_set_updated_at on public.commission_config;
create trigger commission_config_set_updated_at
  before update on public.commission_config
  for each row execute function public.set_updated_at();

alter table public.commission_config enable row level security;

drop policy if exists "commission_config_read_all" on public.commission_config;
create policy "commission_config_read_all" on public.commission_config for select using (true);

drop policy if exists "commission_config_admin_write" on public.commission_config;
create policy "commission_config_admin_write" on public.commission_config for all
  using (public.is_admin()) with check (public.is_admin());

grant select on public.commission_config to anon, authenticated;
-- DML is additionally gated by the admin-only RLS policy above.
grant insert, update on public.commission_config to authenticated;

-- ----------------------------------------------------------
-- Per-ride commission snapshot columns (fare = total_price already exists).
-- ----------------------------------------------------------
alter table public.rides add column if not exists owner_commission numeric(8,3);
alter table public.rides add column if not exists driver_earnings  numeric(8,3);

-- Pure helper: commission for a fare under a given config (never exceeds fare).
create or replace function public.compute_commission(p_fare numeric, p_type text, p_value numeric)
returns numeric language sql immutable as $$
  select least(
    greatest(
      case when p_type = 'percent' then round(p_fare * p_value / 100.0, 3) else p_value end,
      0
    ),
    p_fare
  );
$$;

-- ----------------------------------------------------------
-- Re-create complete_ride to snapshot commission + net earnings.
-- ----------------------------------------------------------
create or replace function public.complete_ride(p_ride uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_customer uuid;
  v_fare numeric;
  v_type text;
  v_value numeric;
  v_commission numeric;
begin
  v_customer := public._ride_driver_guard(p_ride, 'in_progress');

  select fare into v_fare from public.rides where id = p_ride;
  select type, value into v_type, v_value from public.commission_config where id = 1;

  v_commission := public.compute_commission(v_fare, coalesce(v_type, 'fixed'), coalesce(v_value, 1.000));

  update public.rides
     set status = 'completed',
         completed_at = now(),
         payment_status = 'paid',
         owner_commission = v_commission,
         driver_earnings = v_fare - v_commission
   where id = p_ride;

  update public.drivers set status = 'online' where id = auth.uid();
  update public.customers set ride_count = ride_count + 1 where id = v_customer;
  perform public.notify(v_customer, 'ride_completed', 'اكتملت الرحلة', null, p_ride);
end;
$$;

grant execute on function public.complete_ride(uuid) to authenticated;
grant execute on function public.compute_commission(numeric, text, numeric) to authenticated;

-- ----------------------------------------------------------
-- Admin commission statistics.
-- ----------------------------------------------------------
create or replace function public.admin_commission_stats()
returns table (
  today          numeric,
  week           numeric,
  month          numeric,
  all_time       numeric,
  completed_rides bigint,
  avg_commission numeric
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query select
    (select coalesce(sum(owner_commission), 0) from public.rides
       where status = 'completed' and completed_at >= date_trunc('day', now())),
    (select coalesce(sum(owner_commission), 0) from public.rides
       where status = 'completed' and completed_at >= date_trunc('week', now())),
    (select coalesce(sum(owner_commission), 0) from public.rides
       where status = 'completed' and completed_at >= date_trunc('month', now())),
    (select coalesce(sum(owner_commission), 0) from public.rides where status = 'completed'),
    (select count(*) from public.rides where status = 'completed'),
    (select coalesce(round(avg(owner_commission), 3), 0) from public.rides where status = 'completed');
end;
$$;

grant execute on function public.admin_commission_stats() to authenticated;

-- ----------------------------------------------------------
-- Driver's own commission/earnings summary for today.
-- ----------------------------------------------------------
create or replace function public.driver_today_summary()
returns table (gross numeric, commission numeric, net numeric, rides bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  return query select
    coalesce(sum(fare), 0),
    coalesce(sum(owner_commission), 0),
    coalesce(sum(driver_earnings), 0),
    count(*)
  from public.rides
  where driver_id = auth.uid() and status = 'completed'
    and completed_at >= date_trunc('day', now());
end;
$$;

grant execute on function public.driver_today_summary() to authenticated;
