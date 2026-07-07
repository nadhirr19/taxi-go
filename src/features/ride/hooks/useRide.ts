import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rideService, type RideRequestInput } from '@/features/ride/services/rideService';
import { subscribeToRide } from '@/services/realtime';

export const rideKeys = {
  one: (id: string) => ['ride', id] as const,
  mine: ['rides', 'mine'] as const,
  driver: (id: string) => ['ride', id, 'driver'] as const,
};

export function useRequestRide() {
  return useMutation({
    mutationFn: (input: RideRequestInput) => rideService.requestRide(input),
  });
}

/** Live ride: fetches the ride and refetches on any realtime change to it. */
export function useRide(rideId: string | undefined) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!rideId) return;
    const unsub = subscribeToRide(rideId, () => {
      void qc.invalidateQueries({ queryKey: rideKeys.one(rideId) });
      void qc.invalidateQueries({ queryKey: rideKeys.driver(rideId) });
    });
    return unsub;
  }, [rideId, qc]);

  return useQuery({
    queryKey: rideKeys.one(rideId ?? ''),
    queryFn: () => rideService.getRide(rideId as string),
    enabled: Boolean(rideId),
  });
}

export function useRideDriver(rideId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: rideKeys.driver(rideId ?? ''),
    queryFn: () => rideService.getRideDriver(rideId as string),
    enabled: Boolean(rideId) && enabled,
    // Poll so the customer sees the driver's marker move in near real time.
    refetchInterval: enabled ? 4000 : false,
  });
}

export function useMyRides() {
  return useQuery({ queryKey: rideKeys.mine, queryFn: () => rideService.listMyRides() });
}

export function useCancelRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; reason: string }) =>
      rideService.cancelRide(vars.id, vars.reason),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: rideKeys.one(vars.id) });
    },
  });
}

export function useRateRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; rating: number }) =>
      rideService.rateRide(vars.id, vars.rating),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: rideKeys.one(vars.id) });
    },
  });
}
