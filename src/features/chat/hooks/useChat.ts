import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chatService } from '@/features/chat/services/chatService';
import { subscribeToChat } from '@/services/realtime';
import { supabase } from '@/services/supabase';

export const chatKeys = {
  messages: (rideId: string) => ['chat', rideId] as const,
  unread: (rideId: string) => ['chat', rideId, 'unread'] as const,
};

/** Live messages for a ride's conversation. */
export function useMessages(rideId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!rideId) return;
    const unsub = subscribeToChat(rideId, () => {
      void qc.invalidateQueries({ queryKey: chatKeys.messages(rideId) });
      void qc.invalidateQueries({ queryKey: chatKeys.unread(rideId) });
    });
    return unsub;
  }, [rideId, qc]);

  return useQuery({
    queryKey: chatKeys.messages(rideId ?? ''),
    queryFn: () => chatService.list(rideId as string),
    enabled: Boolean(rideId),
  });
}

export function useSendMessage(rideId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { body: string | null; imagePath: string | null }) =>
      chatService.send(rideId, vars.body, vars.imagePath),
    onSuccess: () => qc.invalidateQueries({ queryKey: chatKeys.messages(rideId) }),
  });
}

export function useMarkChatRead(rideId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => chatService.markRead(rideId),
    onSuccess: () => qc.invalidateQueries({ queryKey: chatKeys.unread(rideId) }),
  });
}

export function useUnreadCount(rideId: string | undefined, myId: string | undefined) {
  return useQuery({
    queryKey: chatKeys.unread(rideId ?? ''),
    queryFn: () => chatService.unreadCount(rideId as string, myId as string),
    enabled: Boolean(rideId && myId),
    refetchInterval: 10_000,
  });
}

/**
 * Ephemeral typing indicator over a Supabase Realtime broadcast channel (not
 * persisted). `notifyTyping` broadcasts that we are typing; `otherTyping`
 * reflects the other participant's state, auto-clearing after a short pause.
 */
export function useTyping(rideId: string | undefined, myId: string | undefined) {
  const [otherTyping, setOtherTyping] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const clearTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!rideId || !myId) return;
    const channel = supabase.channel(`typing:${rideId}`, { config: { broadcast: { self: false } } });
    channel
      .on('broadcast', { event: 'typing' }, (payload) => {
        if ((payload.payload as { userId?: string })?.userId === myId) return;
        setOtherTyping(true);
        if (clearTimer.current) window.clearTimeout(clearTimer.current);
        clearTimer.current = window.setTimeout(() => setOtherTyping(false), 3000);
      })
      .subscribe();
    channelRef.current = channel;
    return () => {
      if (clearTimer.current) window.clearTimeout(clearTimer.current);
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [rideId, myId]);

  const notifyTyping = () => {
    channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { userId: myId } });
  };

  return { otherTyping, notifyTyping };
}
