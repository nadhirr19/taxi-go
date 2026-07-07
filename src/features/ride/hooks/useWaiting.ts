import { useMutation, useQueryClient } from '@tanstack/react-query';
import { waitingService } from '@/features/ride/services/waitingService';

export function useWaiting(rideId: string | undefined) {
  const qc = useQueryClient();
  const invalidate = () => {
    if (rideId) {
      void qc.invalidateQueries({ queryKey: ['ride', rideId] });
      void qc.invalidateQueries({ queryKey: ['driver', 'active-ride'] });
    }
  };
  const start = useMutation({ mutationFn: () => waitingService.start(rideId!), onSuccess: invalidate });
  const stop = useMutation({ mutationFn: () => waitingService.stop(rideId!), onSuccess: invalidate });
  return { start, stop };
}
