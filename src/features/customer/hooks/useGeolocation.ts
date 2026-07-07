import { useCallback, useEffect, useState } from 'react';
import { pointInServiceArea } from '@/config/serviceArea';

export interface Coords {
  lat: number;
  lng: number;
}

type GeoStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unsupported';

/** Great-circle distance in kilometres (Haversine). */
export function distanceKm(a: Coords, b: Coords): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Taxi Go serves Kelibia only. Pickup, destination and search results are
 * validated against the Kelibia service-area polygon (see
 * `src/config/serviceArea.ts`); the backend enforces the identical boundary.
 */
export function isWithinServiceArea(point: Coords): boolean {
  return pointInServiceArea(point.lat, point.lng);
}

/**
 * Wraps the browser Geolocation API with explicit status so screens can show
 * locating / denied states instead of a silent failure.
 */
export function useGeolocation() {
  const [status, setStatus] = useState<GeoStatus>('idle');
  const [coords, setCoords] = useState<Coords | null>(null);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unsupported');
      return;
    }
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatus('ready');
      },
      () => setStatus('denied'),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  return { status, coords, retry: locate };
}
