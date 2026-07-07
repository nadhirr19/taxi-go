/**
 * Kelibia service area — the ONLY region Taxi Go operates in.
 *
 * The polygon below covers the town's neighborhoods, the beaches (incl.
 * Mansoura) and the fishing port, and deliberately EXCLUDES Hammam El Ghezaz
 * (to the north) and Azmour (to the south-west).
 *
 * Coordinates are GeoJSON order: [longitude, latitude].
 *
 * >>> To use an exact official boundary, replace `SERVICE_AREA_RING` with the
 *     ring from your GeoJSON (the `coordinates[0]` array of a Polygon Feature).
 *     Keep the backend polygon in `database/migrations/0011_service_area.sql`
 *     in sync so client and server agree. <<<
 */
export type LngLat = [number, number];

export const SERVICE_AREA_RING: LngLat[] = [
  [11.06, 36.88],
  [11.095, 36.886],
  [11.12, 36.875],
  [11.132, 36.852],
  [11.124, 36.834],
  [11.1, 36.82],
  [11.07, 36.821],
  [11.055, 36.845],
  [11.06, 36.88], // closing point
];

/** GeoJSON Feature for the service area (usable directly on a Leaflet layer). */
export const SERVICE_AREA_GEOJSON = {
  type: 'Feature' as const,
  properties: { name: 'Kelibia service area' },
  geometry: {
    type: 'Polygon' as const,
    coordinates: [SERVICE_AREA_RING],
  },
};

/**
 * Ray-casting point-in-polygon test. Returns true when (lat, lng) lies inside
 * the Kelibia service area. Used to reject pickups, destinations and search
 * results outside the boundary on the client (the server enforces the same).
 */
export function pointInServiceArea(lat: number, lng: number): boolean {
  const ring = SERVICE_AREA_RING;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0];
    const yi = ring[i]![1];
    const xj = ring[j]![0];
    const yj = ring[j]![1];
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}
