-- ==========================================================
-- Taxi Go — Migration 0007
-- Wallets + transactions (customer balance, driver earnings), automatic driver
-- earning credit on ride completion, admin balance adjustment, and an
-- admin-only dashboard statistics function. All balances move only through
-- audited, server-side functions/triggers.
-- ==========================================================

-- ----------------------------------------------------------
-- wallets — one per profile (customer or driver)
-- ----------------------------------------------------------
create table if not exists public.wallets (
  id         uuid primary key references public.profiles (id) on delete cascade,
  balance    numeric(10,3) not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

drop trigger if exists wallets_set_updated_at on public.wallets;
create trigger wallets_set_updated_at
  before update on public.wallets
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------
-- wallet_transactions — signed ledger entries
-- ----------------------------------------------------------
create table if not exists public.wallet_transactions (
  id         uuid primary key default gen_random_uuid(),
  wallet_id  uuid not null references public.wallets (id) on delete cascade,
  amount     numeric(10,3) not null,
  type       text not null check (type in ('topup','ride_payment','ride_earning','adjustment')),
  ride_id    uuid references public.rides (id) on delete set null,
  note       text,
  created_at timestamptz not null default now()
);

create index if not exists wallet_tx_wallet_idx on public.wallet_transactions (wallet_id, created_at desc);

-- ----------------------------------------------------------
-- RLS
-- ----------------------------------------------------------
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;

drop policy if exists "wallets_own" on public.wallets;
create policy "wallets_own" on public.wallets for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists "wallet_tx_own" on public.wallet_transactions;
create policy "wallet_tx_own" on public.wallet_transactions for select
  using (wallet_id = auth.uid() or public.is_admin());

grant select on public.wallets to authenticated;
grant select on public.wallet_transactions to authenticated;

-- ----------------------------------------------------------
-- Credit the driver's wallet automatically when a ride completes.
-- ----------------------------------------------------------
create or replace function public.credit_driver_on_complete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed'
     and new.driver_id is not null then
    insert into public.wallets (id, balance) values (new.driver_id, new.fare)
      on conflict (id) do update set balance = public.wallets.balance + new.fare, updated_at = now();
    insert into public.wallet_transactions (wallet_id, amount, type, ride_id, note)
      values (new.driver_id, new.fare, 'ride_earning', new.id, 'Ride earning');
  end if;
  return new;
end;
$$;

drop trigger if exists rides_credit_driver on public.rides;
create trigger rides_credit_driver
  after update on public.rides
  for each row execute function public.credit_driver_on_complete();

-- ----------------------------------------------------------
-- Customer tops up their own wallet (cash handled off-platform / gateway later)
-- ----------------------------------------------------------
create or replace function public.wallet_topup(p_amount numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_amount <= 0 then raise exception 'amount must be positive'; end if;
  insert into public.wallets (id, balance) values (auth.uid(), p_amount)
    on conflict (id) do update set balance = public.wallets.balance + p_amount, updated_at = now();
  insert into public.wallet_transactions (wallet_id, amount, type, note)
    values (auth.uid(), p_amount, 'topup', 'Top up');
end;
$$;

-- ----------------------------------------------------------
-- Admin manually adjusts a balance (positive or negative), audited.
-- ----------------------------------------------------------
create or replace function public.wallet_adjust(p_user uuid, p_amount numeric, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  insert into public.wallets (id, balance) values (p_user, greatest(p_amount, 0))
    on conflict (id) do update set balance = greatest(public.wallets.balance + p_amount, 0), updated_at = now();
  insert into public.wallet_transactions (wallet_id, amount, type, note)
    values (p_user, p_amount, 'adjustment', p_note);
end;
$$;

grant execute on function public.wallet_topup(numeric) to authenticated;
grant execute on function public.wallet_adjust(uuid, numeric, text) to authenticated;

-- ----------------------------------------------------------
-- Admin dashboard statistics (single row), admin-only.
-- ----------------------------------------------------------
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
    (select coalesce(sum(amount),0) from public.wallet_transactions where type = 'ride_earning'),
    (select coalesce(round(avg(fare),3),0) from public.rides where status = 'completed');
end;
$$;

grant execute on function public.admin_dashboard_stats() to authenticated;
