import { supabase } from '@/services/supabase';
import { mapNotification } from '@/services/mappers';
import type { AppNotification } from '@/types/models';

export const notificationsService = {
  async list(): Promise<AppNotification[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []).map(mapNotification);
  },

  async markRead(id: string): Promise<void> {
    const { error } = await supabase.from('notifications').update({ read: true }).eq('id', id);
    if (error) throw error;
  },
};

export const notificationsExtra = {
  async unreadCount(): Promise<number> {
    const { count, error } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('read', false);
    if (error) throw error;
    return count ?? 0;
  },
  async markAllRead(): Promise<void> {
    const { error } = await supabase.rpc('mark_all_notifications_read');
    if (error) throw error;
  },
  async broadcast(title: string, body: string): Promise<number> {
    const { data, error } = await supabase.rpc('admin_broadcast', { p_title: title, p_body: body });
    if (error) throw error;
    return Number(data);
  },
};
