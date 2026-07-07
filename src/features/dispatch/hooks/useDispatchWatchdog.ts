import { useEffect, useState } from 'react';
import { rideService } from '@/features/ride/services/rideService';

/**
 * Drives dispatch from the customer's ride screen while the ride is still
 * searching: periodically expires a stale offer and advances to the next
 * nearest driver. Reports whether no driver is currently available.
 */
export function useDispatchWatchdog(rideId: string | undefined, active: boolean): boolean {
  const [noDrivers, setNoDrivers] = useState(false);

  useEffect(() => {
    if (!rideId || !active) {
      setNoDrivers(false);
      return;
    }
    let stopped = false;

    const tick = async () => {
      try {
        const offer = await rideService.advanceDispatch(rideId);
        if (!stopped) setNoDrivers(offer === null);
      } catch {
        /* transient — retry on next tick */
      }
    };

    void tick();
    const id = window.setInterval(tick, 5000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [rideId, active]);

  return noDrivers;
}
