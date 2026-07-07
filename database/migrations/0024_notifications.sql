-- ==========================================================
-- Taxi Go — Migration 0024
-- Full Notification System (Feature 6) — additive helpers.
--
-- The notifications table, notify(), realtime and per-user RLS already exist and
-- are used throughout. This migration only ADDS: admin announcements (broadcast
-- to every user) and a mark-all-read helper. Localised AR/FR rendering is done
-- client-side by notification `type`. Nothing existing is modified.
-- ==========================================================

-- Broadcast an announcement to every user (admin only).
create or replace function public.admin_broadcast(p_title text, p_body text)
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  insert into public.notifications (user_id, type, title, body)
  select id, 'admin_announcement', p_title, p_body from public.profiles;
  get diagnostics v_count = row_count;
  return v_count;
end; $$;
grant execute on function public.admin_broadcast(text, text) to authenticated;

-- Mark all of the caller's notifications as read.
create or replace function public.mark_all_notifications_read()
returns void language sql security definer set search_path = public as $$
  update public.notifications set read = true where user_id = auth.uid() and read = false;
$$;
grant execute on function public.mark_all_notifications_read() to authenticated;
