import { supabase } from '@/services/supabase';
import { chatService, type ChatMessage } from '@/features/chat/services/chatService';

export interface Conversation {
  rideId: string;
  customerName: string | null;
  driverPublic: string | null;
  rideStatus: string;
  messageCount: number;
  lastMessageAt: string;
  archived: boolean;
}

export const adminChatService = {
  async listConversations(): Promise<Conversation[]> {
    const { data, error } = await supabase.rpc('admin_conversations');
    if (error) throw error;
    return (data ?? []).map((r) => ({
      rideId: r.ride_id,
      customerName: r.customer_name,
      driverPublic: r.driver_public,
      rideStatus: r.ride_status,
      messageCount: Number(r.message_count),
      lastMessageAt: r.last_message_at,
      archived: r.archived,
    }));
  },

  async messages(rideId: string): Promise<ChatMessage[]> {
    return chatService.list(rideId);
  },

  async deleteMessage(id: string): Promise<void> {
    const { error } = await supabase.from('chat_messages').delete().eq('id', id);
    if (error) throw error;
  },

  async archive(rideId: string, archived: boolean): Promise<void> {
    const { error } = await supabase.rpc('admin_archive_conversation', {
      p_ride: rideId,
      p_archived: archived,
    });
    if (error) throw error;
  },
};
