-- ==========================================================
-- Taxi Go — Migration 0018
-- Cancellation logging + progressive warning/penalty system + admin views.
--
-- Design: the existing cancel_ride() is NOT modified. Instead an AFTER UPDATE
-- trigger on rides records every cancellation and, for cancellations that happen
-- AFTER a taxi accepted, updates a rolling 7-day warning counter and applies a
-- progressive penalty. Suspensions are enforced by a BEFORE INSERT trigger on
-- rides (so request_ride is untouched) and never by flipping profiles.status —
-- authentication is left completely alone.
-- ==========================================================

-- ---------- cancellation log ----------
create table if not exists public.ride_cancellations (
  id               uuid primary key default gen_random_uuid(),
  ride_id          uuid not null references public.rides(id) on delete cascade,
  cancelled_by     public.ride_actor not null,
  actor_id         uuid,                       -- profile id of whoever cancelled
  reason           text,                       -- reason code or free text ("Other")
  after_acceptance boolean not null default false,
  created_at       timestamptz not null default now()
);
create index if not exists ride_cancellations_actor_idx
  on public.ride_cancellations (actor_id, created_at desc);
create index if not exists ride_cancellations_ride_idx
  on public.ride_cancellations (ride_id);

alter table public.ride_cancellations enable row level security;
drop policy if exists "ride_cancellations_admin_read" on public.ride_cancellations;
create policy "ride_cancellations_admin_read" on public.ride_cancellations
  for select using (public.is_admin());
drop policy if exists "ride_cancellations_self_read" on public.ride_cancellations;
create policy "ride_cancellations_self_read" on public.ride_cancellations
  for select using (actor_id = auth.uid());
grant select on public.ride_cancellations to authenticated;

-- ---------- per-user warning / penalty state ----------
create table if not exists public.user_penalties (
  user_id           uuid primary key references public.profiles(id) on delete cascade,
  role              text,
  warning_count     int not null default 0,
  penalty_type      text not null default 'none'
                    check (penalty_type in ('none','warning','suspended','admin_review','banned')),
  suspended_until   timestamptz,
  needs_admin_review boolean not null default false,
  warnings_reset_at timestamptz not null default 'epoch',
  updated_at        timestamptz not null default now()
);

alter table public.user_penalties enable row level security;
drop policy if exists "user_penalties_admin_read" on public.user_penalties;
create policy "user_penalties_admin_read" on public.user_penalties
  for select using (public.is_admin());
drop policy if exists "user_penalties_self_read" on public.user_penalties;
create policy "user_penalties_self_read" on public.user_penalties
  for select using (user_id = auth.uid());
grant select on public.user_penalties to authenticated;

-- ---------- log + warning trigger (does NOT touch cancel_ride) ----------
create or replace function public.handle_ride_cancellation()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_actor_id uuid;
  v_after boolean;
  v_role text;
  v_count int;
  v_type text;
  v_until timestamptz;
  v_review boolean := false;
  v_reset timestamptz;
begin
  -- Which party cancelled, and were they past acceptance?
  v_after := old.status in ('accepted', 'arrived', 'in_progress');
  if new.cancelled_by = 'customer' then
    v_actor_id := new.customer_id; v_role := 'customer';
  elsif new.cancelled_by = 'driver' then
    v_actor_id := new.driver_id; v_role := 'driver';
  else
    v_actor_id := null; v_role := 'system';
  end if;

  insert into public.ride_cancellations (ride_id, cancelled_by, actor_id, reason, after_acceptance)
  values (new.id, new.cancelled_by, v_actor_id, new.cancel_reason, v_after);

  -- Only cancellations after acceptance count toward warnings.
  if not v_after or v_actor_id is null then
    return new;
  end if;

  select coalesce(warnings_reset_at, 'epoch') into v_reset
  from public.user_penalties where user_id = v_actor_id;
  v_reset := coalesce(v_reset, 'epoch');

  select count(*) into v_count
  from public.ride_cancellations
  where actor_id = v_actor_id and after_acceptance
    and created_at >= greatest(now() - interval '7 days', v_reset);

  -- Progressive penalty ladder (permanent ban stays an admin-only decision).
  if v_count >= 15 then
    v_type := 'admin_review'; v_review := true; v_until := null;
  elsif v_count >= 10 then
    v_type := 'suspended'; v_until := now() + interval '24 hours';
  elsif v_count >= 8 then
    v_type := 'suspended'; v_until := now() + interval '6 hours';
  elsif v_count >= 5 then
    v_type := 'suspended'; v_until := now() + interval '30 minutes';
  elsif v_count >= 3 then
    v_type := 'warning'; v_until := null;
  else
    v_type := 'none'; v_until := null;
  end if;

  insert into public.user_penalties (user_id, role, warning_count, penalty_type,
                                     suspended_until, needs_admin_review, updated_at)
  values (v_actor_id, v_role, v_count, v_type, v_until, v_review, now())
  on conflict (user_id) do update set
    role = excluded.role,
    warning_count = excluded.warning_count,
    penalty_type = excluded.penalty_type,
    suspended_until = excluded.suspended_until,
    needs_admin_review = public.user_penalties.needs_admin_review or excluded.needs_admin_review,
    updated_at = now();

  if v_type = 'suspended' then
    perform public.notify(v_actor_id, 'penalty_suspended', 'تعليق مؤقت',
      'تم تعليق حسابك مؤقتًا بسبب عدد الإلغاءات.', new.id);
  elsif v_type = 'warning' then
    perform public.notify(v_actor_id, 'penalty_warning', 'تحذير',
      'الرجاء تقليل الإلغاءات بعد قبول الرحلة.', new.id);
  end if;

  return new;
end;
$$;

drop trigger if exists rides_cancellation_log on public.rides;
create trigger rides_cancellation_log
  after update on public.rides
  for each row
  when (old.status is distinct from new.status and new.status = 'cancelled')
  execute function public.handle_ride_cancellation();

-- ---------- enforce active suspensions (request_ride untouched) ----------
create or replace function public.block_suspended_customer()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_until timestamptz;
begin
  select suspended_until into v_until from public.user_penalties where user_id = new.customer_id;
  if v_until is not null and v_until > now() then
    raise exception 'account temporarily suspended due to cancellations until %', v_until;
  end if;
  return new;
end;
$$;

drop trigger if exists rides_block_suspended on public.rides;
create trigger rides_block_suspended
  before insert on public.rides
  for each row execute function public.block_suspended_customer();

-- ---------- admin: list cancellations ----------
create or replace function public.admin_cancellations(p_search text default null, p_by text default null)
returns table (
  id             uuid,
  ride_id        uuid,
  actor_id       uuid,
  cancelled_by   public.ride_actor,
  reason         text,
  after_acceptance boolean,
  created_at     timestamptz,
  customer_name  text,
  customer_phone text,
  taxi_name      text,
  actor_warnings int,
  actor_penalty  text
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select c.id, c.ride_id, c.actor_id, c.cancelled_by, c.reason, c.after_acceptance, c.created_at,
           trim(coalesce(cu.first_name,'') || ' ' || coalesce(cu.last_name,'')) as customer_name,
           cp.phone as customer_phone,
           d.full_name as taxi_name,
           coalesce(up.warning_count, 0) as actor_warnings,
           coalesce(up.penalty_type, 'none') as actor_penalty
    from public.ride_cancellations c
    join public.rides r        on r.id = c.ride_id
    left join public.customers cu on cu.id = r.customer_id
    left join public.profiles cp  on cp.id = r.customer_id
    left join public.drivers d    on d.id = r.driver_id
    left join public.user_penalties up on up.user_id = c.actor_id
    where (p_by is null or c.cancelled_by::text = p_by)
      and (
        p_search is null or p_search = '' or
        c.reason ilike '%'||p_search||'%' or
        d.full_name ilike '%'||p_search||'%' or
        cp.phone ilike '%'||p_search||'%' or
        trim(coalesce(cu.first_name,'') || ' ' || coalesce(cu.last_name,'')) ilike '%'||p_search||'%'
      )
    order by c.created_at desc
    limit 500;
end;
$$;
grant execute on function public.admin_cancellations(text, text) to authenticated;

-- ---------- admin: reset a user's warnings ----------
create or replace function public.admin_reset_warnings(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  insert into public.user_penalties (user_id, warning_count, penalty_type, suspended_until,
                                     needs_admin_review, warnings_reset_at, updated_at)
  values (p_user, 0, 'none', null, false, now(), now())
  on conflict (user_id) do update set
    warning_count = 0, penalty_type = 'none', suspended_until = null,
    needs_admin_review = false, warnings_reset_at = now(), updated_at = now();
end;
$$;
grant execute on function public.admin_reset_warnings(uuid) to authenticated;

-- ---------- admin: permanent ban / customer self penalty read ----------
create or replace function public.admin_ban_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  insert into public.user_penalties (user_id, penalty_type, suspended_until, updated_at)
  values (p_user, 'banned', now() + interval '100 years', now())
  on conflict (user_id) do update set
    penalty_type = 'banned', suspended_until = now() + interval '100 years', updated_at = now();
end;
$$;
grant execute on function public.admin_ban_user(uuid) to authenticated;

create or replace function public.my_active_penalty()
returns table (penalty_type text, suspended_until timestamptz, warning_count int)
language plpgsql stable security definer set search_path = public as $$
begin
  return query select p.penalty_type, p.suspended_until, p.warning_count
  from public.user_penalties p where p.user_id = auth.uid();
end;
$$;
grant execute on function public.my_active_penalty() to authenticated;
