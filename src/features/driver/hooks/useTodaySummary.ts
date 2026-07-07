import { useQuery } from '@tanstack/react-query';
import { summaryService } from '@/features/driver/services/summaryService';

export function useTodaySummary(enabled: boolean) {
  return useQuery({
    queryKey: ['driver', 'today-summary'],
    queryFn: () => summaryService.today(),
    enabled,
    refetchInterval: 30_000,
  });
}
