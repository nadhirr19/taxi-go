import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  destinationChangeService,
  type RequestDestinationChangeInput,
} from '@/features/ride/services/destinationChangeService';
import { subscribeToDestinationChanges } from '@/services/realtime';

/** Driver-side: the pending destination change for the active ride (realtime). */
export function usePendingDestinationChange(rideId: string | undefined) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['ride', rideId, 'pending-dest-change'],
    queryFn: () => destinationChangeService.pendingForRide(rideId!),
    enabled: Boolean(rideId),
  });

  useEffect(() => {
    if (!rideId) return;
    return subscribeToDestinationChanges(rideId, () => {
      void qc.invalidateQueries({ queryKey: ['ride', rideId, 'pending-dest-change'] });
      void qc.invalidateQueries({ queryKey: ['ride', rideId] });
    });
  }, [rideId, qc]);

  return query;
}

export function useRequestDestinationChange(rideId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RequestDestinationChangeInput) => destinationChangeService.request(input),
    onSuccess: () => {
      if (rideId) void qc.invalidateQueries({ queryKey: ['ride', rideId, 'pending-dest-change'] });
    },
  });
}

export function useRespondDestinationChange(rideId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { changeId: string; accept: boolean }) =>
      destinationChangeService.respond(vars.changeId, vars.accept),
    onSuccess: () => {
      if (rideId) {
        void qc.invalidateQueries({ queryKey: ['ride', rideId, 'pending-dest-change'] });
        void qc.invalidateQueries({ queryKey: ['ride', rideId] });
      }
    },
  });
}
