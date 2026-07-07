-- ==========================================================
-- Taxi Go — Migration 0006
-- Role/auth architecture: role-aware signup (customer vs driver), driver
-- document storage records, an approval audit log, and admin-only driver
-- approval workflow functions. Admin accounts are never created here — they are
-- provisioned manually in Supabase and verified by role on login.
-- ==========================================================

-- ----------------------------------------------------------
-- drivers: registration + moderation fields
-- ----------------------------------------------------------
alter table public.drivers add column if not exists email           text;
alter table public.drivers add column if not exists rejection_reason text;
alter table public.drivers add column if not exists vehicle_registration text;
-- drivers has no phone column of its own; this hint is populated at signup
-- (the authoritative phone still lives on auth.users / profiles).
alter table public.drivers add column if not exists phone_hint text;

-- ----------------------------------------------------------
-- Role-aware signup. A new auth user becomes a driver when they registered with
-- role=driver metadata (still gated by admin approval); otherwise a customer.
-- Admin is never self-assignable.
-- ----------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role  public.user_role;
  v_first text := nullif(new.raw_user_meta_data ->> 'first_name', '');
  v_last  text := nullif(new.raw_user_meta_data ->> 'last_name', '');
  v_name  text;
begin
  v_role := case when new.raw_user_meta_data ->> 'role' = 'driver'
                 then 'driver'::public.user_role
                 else 'customer'::public.user_role end;
  v_name := nullif(trim(coalesce(v_first, '') || ' ' || coalesce(v_last, '')), '');

  insert into public.profiles (id, role, phone, email)
  values (new.id, v_role, new.phone, new.email)
  on conflict (id) do nothing;

  if v_role = 'driver' then
    insert into public.drivers (id, full_name, email, phone_hint, approval)
    values (new.id, v_name, new.email, new.phone, 'pending')
    on conflict (id) do nothing;
  else
    insert into public.customers (id, first_name, last_name)
    values (new.id, v_first, v_last)
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------
-- driver_documents — references to files uploaded to Supabase Storage
-- ----------------------------------------------------------
create table if not exists public.driver_documents (
  id           uuid primary key default gen_random_uuid(),
  driver_id    uuid not null references public.drivers (id) on delete cascade,
  doc_type     text not null check (doc_type in
                 ('profile_photo','license','national_id','vehicle_registration','vehicle_photo')),
  storage_path text not null,
  uploaded_at  timestamptz not null default now()
);

create index if not exists driver_documents_driver_idx on public.driver_documents (driver_id);

alter table public.driver_documents enable row level security;

drop policy if exists "driver_docs_own_select" on public.driver_documents;
create policy "driver_docs_own_select" on public.driver_documents for select
  using (driver_id = auth.uid() or public.is_admin());

drop policy if exists "driver_docs_own_insert" on public.driver_documents;
create policy "driver_docs_own_insert" on public.driver_documents for insert
  with check (driver_id = auth.uid());

drop policy if exists "driver_docs_own_delete" on public.driver_documents;
create policy "driver_docs_own_delete" on public.driver_documents for delete
  using (driver_id = auth.uid());

grant select, insert, delete on public.driver_documents to authenticated;

-- ----------------------------------------------------------
-- approval_logs — audit of every moderation action
-- ----------------------------------------------------------
create table if not exists public.approval_logs (
  id         uuid primary key default gen_random_uuid(),
  driver_id  uuid not null references public.drivers (id) on delete cascade,
  action     text not null check (action in ('approved','rejected','suspended','reactivated')),
  reason     text,
  admin_id   uuid,
  at         timestamptz not null default now()
);

create index if not exists approval_logs_driver_idx on public.approval_logs (driver_id, at);

alter table public.approval_logs enable row level security;

drop policy if exists "approval_logs_admin_select" on public.approval_logs;
create policy "approval_logs_admin_select" on public.approval_logs for select
  using (public.is_admin());

grant select on public.approval_logs to authenticated;

-- ----------------------------------------------------------
-- Admin approval workflow (admin-only, self-verifying, audited)
-- ----------------------------------------------------------
create or replace function public.admin_approve_driver(p_driver uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.drivers
     set approval = 'approved', rejection_reason = null,
         status = case when status = 'suspended' then 'offline'::public.driver_status else status end
   where id = p_driver;
  insert into public.approval_logs (driver_id, action, admin_id) values (p_driver, 'approved', auth.uid());
  perform public.notify(p_driver, 'driver_approved', 'تمت الموافقة على حسابك',
                        'يمكنك الآن استقبال الرحلات', null);
end;
$$;

create or replace function public.admin_reject_driver(p_driver uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.drivers
     set approval = 'rejected', rejection_reason = p_reason, status = 'offline'
   where id = p_driver;
  insert into public.approval_logs (driver_id, action, reason, admin_id)
    values (p_driver, 'rejected', p_reason, auth.uid());
  perform public.notify(p_driver, 'driver_rejected', 'تم رفض حسابك', p_reason, null);
end;
$$;

create or replace function public.admin_suspend_driver(p_driver uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.drivers set status = 'suspended' where id = p_driver;
  insert into public.approval_logs (driver_id, action, reason, admin_id)
    values (p_driver, 'suspended', p_reason, auth.uid());
  perform public.notify(p_driver, 'driver_suspended', 'تم إيقاف حسابك مؤقتًا', p_reason, null);
end;
$$;

create or replace function public.admin_reactivate_driver(p_driver uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.drivers set status = 'offline'
   where id = p_driver and approval = 'approved';
  insert into public.approval_logs (driver_id, action, admin_id)
    values (p_driver, 'reactivated', auth.uid());
  perform public.notify(p_driver, 'driver_reactivated', 'تمت إعادة تفعيل حسابك', null, null);
end;
$$;

grant execute on function public.admin_approve_driver(uuid) to authenticated;
grant execute on function public.admin_reject_driver(uuid, text) to authenticated;
grant execute on function public.admin_suspend_driver(uuid, text) to authenticated;
grant execute on function public.admin_reactivate_driver(uuid) to authenticated;

-- ----------------------------------------------------------
-- Admin read access for management screens (profiles + customers).
-- Policies are additive (OR-ed), so owners keep their own-row access.
-- ----------------------------------------------------------
drop policy if exists "profiles_admin_read" on public.profiles;
create policy "profiles_admin_read" on public.profiles for select using (public.is_admin());

drop policy if exists "customers_admin_read" on public.customers;
create policy "customers_admin_read" on public.customers for select using (public.is_admin());
