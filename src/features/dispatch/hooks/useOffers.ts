import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { offerService } from '@/features/dispatch/services/offerService';
import { subscribeToDriverOffers } from '@/services/realtime';

const offersKey = ['driver', 'offers'] as const;

/** Live pending dispatch offers directed at this driver. */
export function useMyOffers(driverId: string | undefined, enabled: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!driverId || !enabled) return;
    const unsub = subscribeToDriverOffers(driverId, () => {
      void qc.invalidateQueries({ queryKey: offersKey });
    });
    return unsub;
  }, [driverId, enabled, qc]);

  return useQuery({
    queryKey: offersKey,
    queryFn: () => offerService.listPending(driverId as string),
    enabled: Boolean(driverId) && enabled,
    refetchInterval: enabled ? 5000 : false,
  });
}

export function useRespondOffer(driverId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: offersKey });
    void qc.invalidateQueries({ queryKey: ['driver', driverId, 'active-ride'] });
    void qc.invalidateQueries({ queryKey: ['driver', driverId] });
  };
  return useMutation({
    mutationFn: (vars: { offerId: string; accept: boolean }) =>
      offerService.respond(vars.offerId, vars.accept),
    onSuccess: invalidate,
  });
}
