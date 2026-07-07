import { useEffect, useRef, useState } from 'react';
import { L, dotIcon, MARKER_COLORS, osmTileLayer } from '@/services/leaflet';
import { searchPlaces, routeBetween, type PlaceResult } from '@/services/osm';
import { pointInServiceArea, SERVICE_AREA_RING } from '@/config/serviceArea';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/utils/cn';

export interface RouteInfo {
  destLat: number;
  destLng: number;
  distanceKm: number;
  durationMin: number;
  destLabel: string;
}

interface MapDestinationPickerProps {
  pickup: { lat: number; lng: number };
  onRoute: (route: RouteInfo | null) => void;
  className?: string;
}

/**
 * Pickup→destination picker on OpenStreetMap (Leaflet). Search with Nominatim
 * or tap the map to set a destination; the driving route + distance/duration
 * come from OSRM. No API key or billing required.
 */
export function MapDestinationPicker({ pickup, onRoute, className }: MapDestinationPickerProps) {
  const { t } = useI18n();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const destMarker = useRef<L.Marker | null>(null);
  const routeLine = useRef<L.Polyline | null>(null);
  const pickupRef = useRef(pickup);
  pickupRef.current = pickup;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [routing, setRouting] = useState(false);
  const [areaError, setAreaError] = useState<string | null>(null);

  const setDestination = useRef((_lat: number, _lng: number, _label: string) => {});
  setDestination.current = async (lat, lng, label) => {
    const m = map.current;
    if (!m) return;

    // Enforce the Kelibia service area — reject anything outside the polygon.
    if (!pointInServiceArea(lat, lng)) {
      setAreaError(t('map.outsideArea'));
      if (destMarker.current) {
        destMarker.current.remove();
        destMarker.current = null;
      }
      if (routeLine.current) {
        routeLine.current.remove();
        routeLine.current = null;
      }
      onRoute(null);
      return;
    }
    setAreaError(null);

    if (!destMarker.current) {
      destMarker.current = L.marker([lat, lng], { icon: dotIcon(MARKER_COLORS.destination) }).addTo(m);
    } else {
      destMarker.current.setLatLng([lat, lng]);
    }
    setRouting(true);
    try {
      const route = await routeBetween(pickupRef.current, { lat, lng });
      if (route) {
        if (routeLine.current) routeLine.current.remove();
        routeLine.current = L.polyline(route.coordinates, { color: '#FFC107', weight: 5 }).addTo(m);
        m.fitBounds(L.latLngBounds(route.coordinates), { padding: [40, 40] });
        onRoute({
          destLat: lat,
          destLng: lng,
          distanceKm: route.distanceKm,
          durationMin: route.durationMin,
          destLabel: label || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        });
      } else {
        onRoute(null);
      }
    } finally {
      setRouting(false);
    }
  };

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: false }).setView(
      [pickupRef.current.lat, pickupRef.current.lng],
      14,
    );
    osmTileLayer().addTo(m);
    // Outline the Kelibia service area for the customer.
    L.polygon(
      SERVICE_AREA_RING.map(([lng, lat]) => [lat, lng] as [number, number]),
      { color: '#FFC107', weight: 2, fillColor: '#FFC107', fillOpacity: 0.06 },
    ).addTo(m);
    L.marker([pickupRef.current.lat, pickupRef.current.lng], {
      icon: dotIcon(MARKER_COLORS.pickup),
    }).addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => {
      void setDestination.current(e.latlng.lat, e.latlng.lng, '');
    });
    map.current = m;
    setTimeout(() => m.invalidateSize(), 0);
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // Debounced Nominatim search.
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    let active = true;
    setSearching(true);
    const id = window.setTimeout(async () => {
      try {
        const r = await searchPlaces(query);
        if (active) setResults(r);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 400);
    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, [query]);

  function choose(place: PlaceResult) {
    setQuery(place.label);
    setResults([]);
    map.current?.setView([place.lat, place.lng], 15);
    void setDestination.current(place.lat, place.lng, place.label);
  }

  return (
    <div className={cn('relative', className)}>
      <div className="absolute inset-x-3 top-3 z-[1000]">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('map.searchPlaceholder')}
          className="h-12 w-full rounded-2xl border border-border bg-surface/95 px-4 text-ink shadow-card outline-none backdrop-blur focus:border-brand focus:ring-2 focus:ring-brand/40"
        />
        {(results.length > 0 || searching) && (
          <ul className="mt-1 max-h-56 overflow-y-auto rounded-2xl border border-border bg-card shadow-card-lg">
            {searching && <li className="px-4 py-2 text-sm text-muted">{t('map.searching')}</li>}
            {results.map((r, i) => (
              <li key={`${r.lat}-${r.lng}-${i}`}>
                <button
                  type="button"
                  onClick={() => choose(r)}
                  className="block w-full truncate px-4 py-2 text-start text-sm text-ink hover:bg-surface"
                >
                  {r.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div ref={el} className="h-full w-full overflow-hidden rounded-2xl" />
      {areaError && (
        <div className="absolute inset-x-3 bottom-3 z-[1000] rounded-2xl bg-danger px-4 py-2 text-center text-sm font-medium text-white shadow-card-lg">
          {areaError}
        </div>
      )}
      {routing && !areaError && (
        <div className="absolute inset-x-0 bottom-3 z-[1000] text-center">
          <span className="rounded-full bg-ink/80 px-3 py-1 text-xs text-white">
            {t('map.routing')}
          </span>
        </div>
      )}
    </div>
  );
}
