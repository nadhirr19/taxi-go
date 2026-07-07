import { useQuery } from '@tanstack/react-query';
import { ridesAdminService } from '@/features/admin/services/ridesAdminService';

export function useAdminRides() {
  return useQuery({
    queryKey: ['admin', 'rides'],
    queryFn: () => ridesAdminService.list(),
    refetchInterval: 20_000,
  });
}
