import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { stopsService, type StopInput } from '@/features/ride/services/stopsService';
import { subscribeToStops } from '@/services/realtime';

export function useRideStops(rideId: string | undefined) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['ride', rideId, 'stops'],
    queryFn: () => stopsService.list(rideId!),
    enabled: Boolean(rideId),
  });
  useEffect(() => {
    if (!rideId) return;
    return subscribeToStops(rideId, () => {
      void qc.invalidateQueries({ queryKey: ['ride', rideId, 'stops'] });
      void qc.invalidateQueries({ queryKey: ['ride', rideId] });
    });
  }, [rideId, qc]);
  return query;
}

export function useSaveStops(rideId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { stops: StopInput[]; totalDistanceKm: number; totalDurationMin: number }) =>
      stopsService.save(rideId!, vars.stops, vars.totalDistanceKm, vars.totalDurationMin),
    onSuccess: () => {
      if (rideId) {
        void qc.invalidateQueries({ queryKey: ['ride', rideId, 'stops'] });
        void qc.invalidateQueries({ queryKey: ['ride', rideId] });
      }
    },
  });
}
