import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminChatService } from '@/features/chat/services/adminChatService';

const convKey = ['admin', 'conversations'] as const;

export function useAdminConversations() {
  return useQuery({ queryKey: convKey, queryFn: () => adminChatService.listConversations() });
}

export function useAdminMessages(rideId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'chat', rideId ?? ''],
    queryFn: () => adminChatService.messages(rideId as string),
    enabled: Boolean(rideId),
  });
}

export function useDeleteMessage(rideId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminChatService.deleteMessage(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'chat', rideId] });
      void qc.invalidateQueries({ queryKey: convKey });
    },
  });
}

export function useArchiveConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { rideId: string; archived: boolean }) =>
      adminChatService.archive(vars.rideId, vars.archived),
    onSuccess: () => qc.invalidateQueries({ queryKey: convKey }),
  });
}
