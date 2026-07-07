import { useQuery } from '@tanstack/react-query';
import { shiftsService } from '@/features/admin/services/shiftsService';

export function useAdminShifts() {
  return useQuery({
    queryKey: ['admin', 'shifts'],
    queryFn: () => shiftsService.list(),
    refetchInterval: 20_000,
  });
}
