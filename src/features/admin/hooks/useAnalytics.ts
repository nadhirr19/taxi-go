import { useQuery } from '@tanstack/react-query';
import { analyticsService } from '@/features/admin/services/analyticsService';

export function useAnalytics(fromIso: string, toIso: string) {
  return useQuery({
    queryKey: ['admin', 'analytics', fromIso, toIso],
    queryFn: () => analyticsService.load(fromIso, toIso),
  });
}
