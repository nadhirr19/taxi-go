import { supabase } from '@/services/supabase';

const CHAT_BUCKET = 'chat-images';

export interface ChatMessage {
  id: string;
  rideId: string;
  senderId: string;
  senderRole: 'customer' | 'driver';
  body: string | null;
  imagePath: string | null;
  createdAt: string;
  deliveredAt: string;
  readAt: string | null;
}

interface Row {
  id: string;
  ride_id: string;
  sender_id: string;
  sender_role: 'customer' | 'driver';
  body: string | null;
  image_path: string | null;
  created_at: string;
  delivered_at: string;
  read_at: string | null;
}

function map(r: Row): ChatMessage {
  return {
    id: r.id,
    rideId: r.ride_id,
    senderId: r.sender_id,
    senderRole: r.sender_role,
    body: r.body,
    imagePath: r.image_path,
    createdAt: r.created_at,
    deliveredAt: r.delivered_at,
    readAt: r.read_at,
  };
}

export const chatService = {
  async list(rideId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('ride_id', rideId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(map);
  },

  async send(rideId: string, body: string | null, imagePath: string | null): Promise<void> {
    const { error } = await supabase.rpc('send_chat_message', {
      p_ride: rideId,
      p_body: body,
      p_image_path: imagePath,
    });
    if (error) throw error;
  },

  async markRead(rideId: string): Promise<void> {
    const { error } = await supabase.rpc('mark_chat_read', { p_ride: rideId });
    if (error) throw error;
  },

  async uploadImage(rideId: string, file: File): Promise<string> {
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${rideId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(CHAT_BUCKET).upload(path, file, { upsert: false });
    if (error) throw error;
    return path;
  },

  async imageUrl(path: string): Promise<string | null> {
    const { data, error } = await supabase.storage.from(CHAT_BUCKET).createSignedUrl(path, 3600);
    if (error) return null;
    return data.signedUrl;
  },

  async unreadCount(rideId: string, myId: string): Promise<number> {
    const { count, error } = await supabase
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('ride_id', rideId)
      .neq('sender_id', myId)
      .is('read_at', null);
    if (error) throw error;
    return count ?? 0;
  },
};
