import { env } from '@/config/env';
import { pointInServiceArea } from '@/config/serviceArea';

/**
 * OpenStreetMap-based geocoding and routing — no API key or billing required.
 * Search uses Nominatim; driving routes/ETA use the public OSRM router.
 */

export interface PlaceResult {
  label: string;
  lat: number;
  lng: number;
}

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
  /** Route geometry as [lat, lng] pairs for drawing a polyline. */
  coordinates: [number, number][];
}

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const OSRM = 'https://router.project-osrm.org/route/v1/driving';

/** Free-text place search, biased toward the service area. */
export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const { lat, lng } = env.serviceCenter;
  const params = new URLSearchParams({
    q,
    format: 'json',
    limit: '10',
    addressdetails: '0',
    // Constrain the search window to the Kelibia area.
    viewbox: `${lng - 0.12},${lat + 0.09},${lng + 0.12},${lat - 0.09}`,
    bounded: '1',
  });
  const res = await fetch(`${NOMINATIM}?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('search failed');
  const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  return data
    .map((d) => ({ label: d.display_name, lat: Number(d.lat), lng: Number(d.lon) }))
    // Reject anything outside the Kelibia service-area polygon.
    .filter((p) => pointInServiceArea(p.lat, p.lng));
}

/** Driving route between two points via OSRM. */
export async function routeBetween(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): Promise<RouteResult | null> {
  const url =
    `${OSRM}/${from.lng},${from.lat};${to.lng},${to.lat}` +
    `?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = (await res.json()) as {
    code: string;
    routes: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
  };
  const route = data.routes?.[0];
  if (data.code !== 'Ok' || !route) return null;
  return {
    distanceKm: route.distance / 1000,
    durationMin: route.duration / 60,
    // GeoJSON is [lng, lat]; Leaflet wants [lat, lng].
    coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
  };
}

/**
 * Total distance/duration across an ordered list of waypoints
 * (pickup → stops… → destination), summing per-leg OSRM routes.
 */
export async function routeThrough(
  points: { lat: number; lng: number }[],
): Promise<{ distanceKm: number; durationMin: number } | null> {
  if (points.length < 2) return null;
  let distanceKm = 0;
  let durationMin = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const leg = await routeBetween(points[i]!, points[i + 1]!);
    if (!leg) return null;
    distanceKm += leg.distanceKm;
    durationMin += leg.durationMin;
  }
  return { distanceKm, durationMin };
}
