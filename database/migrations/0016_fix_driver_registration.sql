-- ==========================================================
-- Taxi Go — Migration 0016
-- Fix Taxi registration: guarantee a `public.drivers` row is created.
--
-- The signup trigger (handle_new_user) inserts a minimal drivers row for
-- role=driver, but the app previously saved the registration details with a
-- bare UPDATE. An UPDATE that matches no row SUCCEEDS with 0 rows affected (no
-- error), so if the row wasn't present the details were silently dropped and no
-- driver row ever appeared. This RPC replaces that with an idempotent UPSERT
-- that CREATES the row if missing and fills it in otherwise — so a driver row
-- always exists in 'pending' after registration, regardless of trigger timing.
--
-- SECURITY DEFINER so it works under RLS; it only ever writes the caller's own
-- row (id = auth.uid()) and hard-codes approval='pending' (no escalation).
-- ==========================================================

create or replace function public.register_driver_details(
  p_full_name            text,
  p_national_id          text,
  p_license_number       text,
  p_vehicle_type         text,
  p_vehicle_registration text,
  p_plate_number         text default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'driver') then
    raise exception 'not a driver profile';
  end if;

  insert into public.drivers (
    id, full_name, national_id, license_number, vehicle_type,
    vehicle_registration, plate_number, approval, status
  )
  values (
    v_uid, p_full_name, p_national_id, p_license_number, p_vehicle_type,
    p_vehicle_registration, coalesce(p_plate_number, p_vehicle_registration), 'pending', 'offline'
  )
  on conflict (id) do update set
    full_name            = coalesce(excluded.full_name, public.drivers.full_name),
    national_id          = coalesce(excluded.national_id, public.drivers.national_id),
    license_number       = coalesce(excluded.license_number, public.drivers.license_number),
    vehicle_type         = coalesce(excluded.vehicle_type, public.drivers.vehicle_type),
    vehicle_registration = coalesce(excluded.vehicle_registration, public.drivers.vehicle_registration),
    plate_number         = coalesce(excluded.plate_number, public.drivers.plate_number);
    -- NOTE: approval/status intentionally untouched on update, so an already
    -- approved driver re-running registration is never downgraded.

  return v_uid;
end;
$$;

grant execute on function public.register_driver_details(text, text, text, text, text, text)
  to authenticated;
