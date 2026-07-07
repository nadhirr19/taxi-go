-- ==========================================================
-- Taxi Go — Migration 0009
-- Realtime customer↔driver chat scoped to a ride. Messages are stored in
-- Supabase with delivered/read timestamps. Only the ride's customer and its
-- assigned driver can read/write a conversation; admins can read all, delete
-- messages, and archive conversations for moderation.
-- ==========================================================

create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  ride_id     uuid not null references public.rides (id) on delete cascade,
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  sender_role text not null check (sender_role in ('customer','driver')),
  body        text,
  image_path  text,
  created_at  timestamptz not null default now(),
  delivered_at timestamptz not null default now(),
  read_at     timestamptz,
  constraint chat_message_has_content check (body is not null or image_path is not null)
);

create index if not exists chat_messages_ride_idx on public.chat_messages (ride_id, created_at);
create index if not exists chat_messages_unread_idx
  on public.chat_messages (ride_id) where read_at is null;

create table if not exists public.chat_archives (
  ride_id     uuid primary key references public.rides (id) on delete cascade,
  archived_at timestamptz not null default now(),
  archived_by uuid
);

-- ----------------------------------------------------------
-- RLS
-- ----------------------------------------------------------
alter table public.chat_messages enable row level security;
alter table public.chat_archives enable row level security;

-- Participants (ride customer or assigned driver) and admins may read.
drop policy if exists "chat_read" on public.chat_messages;
create policy "chat_read" on public.chat_messages for select
  using (
    exists (
      select 1 from public.rides r
      where r.id = ride_id and (r.customer_id = auth.uid() or r.driver_id = auth.uid())
    )
    or public.is_admin()
  );

-- Admins may delete messages (moderation). Sending is done via a function.
drop policy if exists "chat_admin_delete" on public.chat_messages;
create policy "chat_admin_delete" on public.chat_messages for delete
  using (public.is_admin());

drop policy if exists "chat_archives_admin" on public.chat_archives;
create policy "chat_archives_admin" on public.chat_archives for select
  using (public.is_admin());

grant select on public.chat_messages to authenticated;
grant delete on public.chat_messages to authenticated; -- RLS restricts to admin
grant select on public.chat_archives to authenticated;

-- ----------------------------------------------------------
-- Send a message (customer or assigned driver only). Determines the sender's
-- role from the ride, so it can't be spoofed. Notifies the other party.
-- ----------------------------------------------------------
create or replace function public.send_chat_message(p_ride uuid, p_body text, p_image_path text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_customer uuid;
  v_driver uuid;
  v_role text;
  v_recipient uuid;
  v_id uuid;
begin
  select customer_id, driver_id into v_customer, v_driver from public.rides where id = p_ride;
  if v_customer is null then raise exception 'ride not found'; end if;

  if v_uid = v_customer then
    v_role := 'customer'; v_recipient := v_driver;
  elsif v_uid = v_driver then
    v_role := 'driver'; v_recipient := v_customer;
  else
    raise exception 'not a participant';
  end if;

  if coalesce(nullif(trim(p_body), ''), p_image_path) is null then
    raise exception 'empty message';
  end if;

  insert into public.chat_messages (ride_id, sender_id, sender_role, body, image_path)
  values (p_ride, v_uid, v_role, nullif(trim(p_body), ''), p_image_path)
  returning id into v_id;

  if v_recipient is not null then
    perform public.notify(v_recipient, 'chat_message', 'رسالة جديدة',
                          coalesce(nullif(trim(p_body), ''), '📷'), p_ride);
  end if;
  return v_id;
end;
$$;

-- Mark the other party's messages in a ride as read.
create or replace function public.mark_chat_read(p_ride uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if not exists (
    select 1 from public.rides r
    where r.id = p_ride and (r.customer_id = v_uid or r.driver_id = v_uid)
  ) then
    raise exception 'not a participant';
  end if;
  update public.chat_messages
     set read_at = now()
   where ride_id = p_ride and sender_id <> v_uid and read_at is null;
end;
$$;

-- ----------------------------------------------------------
-- Admin moderation
-- ----------------------------------------------------------
create or replace function public.admin_conversations()
returns table (
  ride_id        uuid,
  customer_name  text,
  driver_public  text,
  ride_status    public.ride_status,
  message_count  bigint,
  last_message_at timestamptz,
  archived       boolean
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
    select r.id,
           nullif(trim(coalesce(cu.first_name,'') || ' ' || coalesce(cu.last_name,'')), ''),
           d.public_id,
           r.status,
           count(m.id),
           max(m.created_at),
           (a.ride_id is not null)
    from public.rides r
    join public.chat_messages m on m.ride_id = r.id
    left join public.customers cu on cu.id = r.customer_id
    left join public.drivers d on d.id = r.driver_id
    left join public.chat_archives a on a.ride_id = r.id
    group by r.id, cu.first_name, cu.last_name, d.public_id, r.status, a.ride_id
    order by max(m.created_at) desc;
end;
$$;

create or replace function public.admin_archive_conversation(p_ride uuid, p_archived boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_archived then
    insert into public.chat_archives (ride_id, archived_by) values (p_ride, auth.uid())
      on conflict (ride_id) do update set archived_at = now(), archived_by = auth.uid();
  else
    delete from public.chat_archives where ride_id = p_ride;
  end if;
end;
$$;

grant execute on function public.send_chat_message(uuid, text, text) to authenticated;
grant execute on function public.mark_chat_read(uuid) to authenticated;
grant execute on function public.admin_conversations() to authenticated;
grant execute on function public.admin_archive_conversation(uuid, boolean) to authenticated;

-- Realtime for live messages.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
exception when duplicate_object then null;
end$$;
