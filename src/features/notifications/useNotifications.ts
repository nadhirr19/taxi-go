import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsService, notificationsExtra } from '@/features/notifications/notificationsService';
import { subscribeToNotifications } from '@/services/realtime';

export const notificationKeys = { list: ['notifications'] as const };

export function useNotifications(userId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const unsub = subscribeToNotifications(userId, () => {
      void qc.invalidateQueries({ queryKey: notificationKeys.list });
    });
    return unsub;
  }, [userId, qc]);

  return useQuery({
    queryKey: notificationKeys.list,
    queryFn: () => notificationsService.list(),
    enabled: Boolean(userId),
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationsService.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationKeys.list }),
  });
}

export function useUnreadCount(userId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    return subscribeToNotifications(userId, () => {
      void qc.invalidateQueries({ queryKey: ['notifications', 'unread'] });
      void qc.invalidateQueries({ queryKey: notificationKeys.list });
    });
  }, [userId, qc]);
  return useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => notificationsExtra.unreadCount(),
    enabled: Boolean(userId),
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => notificationsExtra.markAllRead(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: notificationKeys.list });
      void qc.invalidateQueries({ queryKey: ['notifications', 'unread'] });
    },
  });
}

export function useBroadcast() {
  return useMutation({
    mutationFn: (vars: { title: string; body: string }) =>
      notificationsExtra.broadcast(vars.title, vars.body),
  });
}
