import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { driverService } from '@/features/driver/services/driverService';
import { subscribeToDriverRides, subscribeToSearchingRides } from '@/services/realtime';

export const driverKeys = {
  me: (id: string) => ['driver', id] as const,
  searching: ['rides', 'searching'] as const,
  active: (id: string) => ['driver', id, 'active-ride'] as const,
  trips: (id: string) => ['driver', id, 'trips'] as const,
};

export function useMyDriver(userId: string | undefined) {
  return useQuery({
    queryKey: driverKeys.me(userId ?? ''),
    queryFn: () => driverService.getMyDriver(userId as string),
    enabled: Boolean(userId),
  });
}

export function useSetOnline(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (online: boolean) => driverService.setOnline(online),
    onSuccess: () => qc.invalidateQueries({ queryKey: driverKeys.me(userId) }),
  });
}

/** Shift controls: start/end a shift and toggle break. */
export function useShiftControls(userId: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: driverKeys.me(userId) });
  return {
    start: useMutation({ mutationFn: () => driverService.startShift(), onSuccess: invalidate }),
    end: useMutation({ mutationFn: () => driverService.endShift(), onSuccess: invalidate }),
    setBreak: useMutation({
      mutationFn: (on: boolean) => driverService.setBreak(on),
      onSuccess: invalidate,
    }),
  };
}

/** Open ride requests, live. Only polled/subscribed while the driver is online. */
export function useSearchingRides(enabled: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const unsub = subscribeToSearchingRides(() => {
      void qc.invalidateQueries({ queryKey: driverKeys.searching });
    });
    return unsub;
  }, [enabled, qc]);

  return useQuery({
    queryKey: driverKeys.searching,
    queryFn: () => driverService.listSearching(),
    enabled,
    refetchInterval: enabled ? 15_000 : false,
  });
}

export function useActiveRide(userId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const unsub = subscribeToDriverRides(userId, () => {
      void qc.invalidateQueries({ queryKey: driverKeys.active(userId) });
      void qc.invalidateQueries({ queryKey: driverKeys.trips(userId) });
    });
    return unsub;
  }, [userId, qc]);

  return useQuery({
    queryKey: driverKeys.active(userId ?? ''),
    queryFn: () => driverService.myActiveRide(userId as string),
    enabled: Boolean(userId),
  });
}

export function useMyTrips(userId: string | undefined) {
  return useQuery({
    queryKey: driverKeys.trips(userId ?? ''),
    queryFn: () => driverService.listMyTrips(userId as string),
    enabled: Boolean(userId),
  });
}

export function useDriverActions(userId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: driverKeys.active(userId) });
    void qc.invalidateQueries({ queryKey: driverKeys.searching });
    void qc.invalidateQueries({ queryKey: driverKeys.me(userId) });
  };
  return {
    accept: useMutation({ mutationFn: (id: string) => driverService.accept(id), onSuccess: invalidate }),
    arrived: useMutation({ mutationFn: (id: string) => driverService.arrived(id), onSuccess: invalidate }),
    start: useMutation({ mutationFn: (id: string) => driverService.start(id), onSuccess: invalidate }),
    complete: useMutation({ mutationFn: (id: string) => driverService.complete(id), onSuccess: invalidate }),
    cancel: useMutation({
      mutationFn: (vars: { id: string; reason: string }) => driverService.cancel(vars.id, vars.reason),
      onSuccess: invalidate,
    }),
  };
}

/** Broadcasts the driver's GPS to the server while online (throttled). */
export function useLocationBroadcast(active: boolean) {
  const last = useRef(0);
  useEffect(() => {
    if (!active || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - last.current < 8000) return;
        last.current = now;
        void driverService.setLocation(pos.coords.latitude, pos.coords.longitude);
      },
      undefined,
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [active]);
}
