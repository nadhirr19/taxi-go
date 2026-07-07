import { useMutation, useQueryClient } from '@tanstack/react-query';
import { roundTripService } from '@/features/ride/services/roundTripService';

export function useSetRoundTrip(rideId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      enabled: boolean;
      waitMinutes: number;
      returnDistanceKm: number;
      returnDurationMin: number;
    }) =>
      roundTripService.set(
        rideId!,
        vars.enabled,
        vars.waitMinutes,
        vars.returnDistanceKm,
        vars.returnDurationMin,
      ),
    onSuccess: () => {
      if (rideId) void qc.invalidateQueries({ queryKey: ['ride', rideId] });
    },
  });
}
