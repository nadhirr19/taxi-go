import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancellationsService,
  type CancelFilter,
} from '@/features/admin/services/cancellationsService';

export function useAdminCancellations(search: string, filter: CancelFilter) {
  return useQuery({
    queryKey: ['admin', 'cancellations', search, filter],
    queryFn: () => cancellationsService.list(search, filter),
  });
}

export function useResetWarnings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => cancellationsService.resetWarnings(userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'cancellations'] }),
  });
}
