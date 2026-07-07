import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { scheduledService, type CreateScheduledInput } from '@/features/ride/services/scheduledService';

export function useScheduledRides() {
  return useQuery({ queryKey: ['scheduled-rides'], queryFn: () => scheduledService.list() });
}

export function useCreateScheduledRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateScheduledInput) => scheduledService.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['scheduled-rides'] }),
  });
}

export function useCancelScheduledRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => scheduledService.cancel(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['scheduled-rides'] }),
  });
}
