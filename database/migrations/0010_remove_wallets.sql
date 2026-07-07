-- ==========================================================
-- Taxi Go — Migration 0010
-- Remove the wallet feature. Taxi Go is cash-only: drivers collect fares
-- directly from customers. This drops the wallet tables, the auto-credit
-- trigger, and the wallet functions, and redefines the admin dashboard stats
-- so driver earnings are derived from completed cash rides instead.
-- ==========================================================

-- Redefine dashboard stats first so it no longer depends on wallet_transactions.
create or replace function public.admin_dashboard_stats()
returns table (
  total_customers       bigint,
  total_drivers         bigint,
  pending_drivers       bigint,
  online_drivers        bigint,
  active_rides          bigint,
  completed_rides       bigint,
  cancelled_rides       bigint,
  revenue_total         numeric,
  revenue_today         numeric,
  driver_earnings_total numeric,
  avg_fare              numeric
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query select
    (select count(*) from public.customers),
    (select count(*) from public.drivers),
    (select count(*) from public.drivers where approval = 'pending'),
    (select count(*) from public.drivers where status = 'online'),
    (select count(*) from public.rides where status in ('searching','accepted','arrived','in_progress')),
    (select count(*) from public.rides where status = 'completed'),
    (select count(*) from public.rides where status = 'cancelled'),
    (select coalesce(sum(fare),0) from public.rides where status = 'completed'),
    (select coalesce(sum(fare),0) from public.rides
       where status = 'completed' and completed_at >= date_trunc('day', now())),
    -- Cash model: driver earnings = total completed fares.
    (select coalesce(sum(fare),0) from public.rides where status = 'completed'),
    (select coalesce(round(avg(fare),3),0) from public.rides where status = 'completed');
end;
$$;

-- Drop the wallet auto-credit trigger + function.
drop trigger if exists rides_credit_driver on public.rides;
drop function if exists public.credit_driver_on_complete() cascade;

-- Drop wallet operations.
drop function if exists public.wallet_topup(numeric) cascade;
drop function if exists public.wallet_adjust(uuid, numeric, text) cascade;

-- Drop wallet tables.
drop table if exists public.wallet_transactions cascade;
drop table if exists public.wallets cascade;
