import { useEffect, useRef, useState } from 'react';
import { driverService } from '@/features/driver/services/driverService';
import { distanceKm } from '@/features/customer/hooks/useGeolocation';
import { createLocationBroadcaster, type LivePosition } from '@/services/realtime';
import type { Ride } from '@/types/models';
import {
  APPROACHING_DEST_METERS,
  DESTINATION_RADIUS_METERS,
  LOCATION_BROADCAST_MS,
  PICKUP_RADIUS_METERS,
  START_DISTANCE_METERS,
  START_SPEED_KMH,
  TRANSITION_RETRY_MS,
} from '@/config/rideAutomation';

interface RideTransitions {
  arrived: (id: string) => void;
  start: (id: string) => void;
  complete: (id: string) => void;
}

/** Bearing (0–360°, 0 = north) from point a to point b. */
function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

export function useRideAutomation(
  ride: Ride | null | undefined,
  transitions: RideTransitions,
): { approaching: boolean; position: LivePosition | null } {
  const [approaching, setApproaching] = useState(false);
  const [position, setPosition] = useState<LivePosition | null>(null);

  const rideRef = useRef(ride);
  rideRef.current = ride;
  const transitionsRef = useRef(transitions);
  transitionsRef.current = transitions;

  const lastBroadcast = useRef(0);
  const lastFix = useRef<{ lat: number; lng: number; t: number } | null>(null);
  const acted = useRef<{ status: string; t: number } | null>(null);
  const heading = useRef<number | null>(null);

  const rideId = ride?.id;

  useEffect(() => {
    if (!rideId || !('geolocation' in navigator)) return;
    const broadcaster = createLocationBroadcaster(rideId);

    const onFix = (pos: GeolocationPosition) => {
      const r = rideRef.current;
      if (!r) return;
      const now = Date.now();
      const cur = { lat: pos.coords.latitude, lng: pos.coords.longitude };

      // Heading: device value if present, else derived from movement.
      if (pos.coords.heading != null && !Number.isNaN(pos.coords.heading)) {
        heading.current = pos.coords.heading;
      } else if (lastFix.current && distanceKm(lastFix.current, cur) * 1000 > 3) {
        heading.current = bearing(lastFix.current, cur);
      }
      const live: LivePosition = { lat: cur.lat, lng: cur.lng, heading: heading.current };
      setPosition(live);

      // Broadcast live (instant realtime) + persist throttled to the DB (recovery).
      if (now - lastBroadcast.current >= LOCATION_BROADCAST_MS) {
        lastBroadcast.current = now;
        broadcaster.send(live);
        void driverService.setLocation(cur.lat, cur.lng);
      }

      // Speed in km/h — prefer the device value, else derive from the last fix.
      let speedKmh = pos.coords.speed != null && pos.coords.speed >= 0 ? pos.coords.speed * 3.6 : 0;
      if ((pos.coords.speed == null || pos.coords.speed < 0) && lastFix.current) {
        const dt = (now - lastFix.current.t) / 1000;
        if (dt > 0) speedKmh = distanceKm(lastFix.current, cur) * (1000 / dt) * 3.6;
      }
      lastFix.current = { ...cur, t: now };

      const dPickup =
        r.pickupLat != null && r.pickupLng != null
          ? distanceKm(cur, { lat: r.pickupLat, lng: r.pickupLng }) * 1000
          : Infinity;
      const dDest =
        r.destLat != null && r.destLng != null
          ? distanceKm(cur, { lat: r.destLat, lng: r.destLng }) * 1000
          : Infinity;

      setApproaching(r.status === 'in_progress' && dDest <= APPROACHING_DEST_METERS);

      // Dispatch at most once per status, retrying if it hasn't advanced.
      if (acted.current?.status === r.status && now - acted.current.t < TRANSITION_RETRY_MS) return;

      if (r.status === 'accepted' && dPickup <= PICKUP_RADIUS_METERS) {
        acted.current = { status: 'accepted', t: now };
        transitionsRef.current.arrived(r.id);
      } else if (
        r.status === 'arrived' &&
        (speedKmh > START_SPEED_KMH || dPickup > START_DISTANCE_METERS)
      ) {
        acted.current = { status: 'arrived', t: now };
        transitionsRef.current.start(r.id);
      } else if (r.status === 'in_progress' && dDest <= DESTINATION_RADIUS_METERS) {
        acted.current = { status: 'in_progress', t: now };
        transitionsRef.current.complete(r.id);
      }
    };

    // GPS loss / errors: do nothing — automation resumes when fixes return.
    const onError = () => {};

    const watchId = navigator.geolocation.watchPosition(onFix, onError, {
      enableHighAccuracy: true,
      maximumAge: 3000,
      timeout: 20000,
    });
    return () => {
      navigator.geolocation.clearWatch(watchId);
      broadcaster.close();
    };
    // Keyed on rideId only: a status change won't restart the watch.
  }, [rideId]);

  return { approaching, position };
}
