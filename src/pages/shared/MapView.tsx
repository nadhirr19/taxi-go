import { useEffect, useRef } from 'react';
import { L, dotIcon, MARKER_COLORS, osmTileLayer } from '@/services/leaflet';
import { env } from '@/config/env';
import { cn } from '@/utils/cn';

export interface MapMarker {
  lat: number;
  lng: number;
  label?: string;
  kind?: 'pickup' | 'driver' | 'destination';
}

interface MapViewProps {
  center?: { lat: number; lng: number };
  markers?: MapMarker[];
  zoom?: number;
  className?: string;
}

/** Read-only OpenStreetMap view with colored markers (Leaflet). */
export function MapView({ center, markers = [], zoom = 14, className }: MapViewProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  const resolvedCenter = center ?? env.serviceCenter;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: false }).setView(
      [resolvedCenter.lat, resolvedCenter.lng],
      zoom,
    );
    osmTileLayer().addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    setTimeout(() => m.invalidateSize(), 0);
    return () => {
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    const lg = layer.current;
    if (!m || !lg) return;
    lg.clearLayers();
    const pts: [number, number][] = [];
    for (const mk of markers) {
      L.marker([mk.lat, mk.lng], {
        icon: dotIcon(mk.kind ? MARKER_COLORS[mk.kind] : '#121212'),
      }).addTo(lg);
      pts.push([mk.lat, mk.lng]);
    }
    if (pts.length === 1 && pts[0]) m.setView(pts[0], zoom);
    else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [40, 40] });
  }, [markers, zoom]);

  return <div ref={el} className={cn('overflow-hidden rounded-2xl', className)} />;
}
