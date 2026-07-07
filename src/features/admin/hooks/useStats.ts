import { useQuery } from '@tanstack/react-query';
import { statsService } from '@/features/admin/services/statsService';

export function useAdminStats() {
  return useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => statsService.get(),
    refetchInterval: 30_000,
  });
}
