import { useEffect, useRef } from 'react';
import {
  L,
  ROUTE_COLOR,
  destinationPinIcon,
  osmTileLayer,
  personIcon,
  taxiIcon,
} from '@/services/leaflet';
import { routeBetween } from '@/services/osm';
import { cn } from '@/utils/cn';

interface LatLng {
  lat: number;
  lng: number;
}

interface LiveTripMapProps {
  /** The moving taxi. */
  driver: LatLng | null;
  /** The point the taxi is routing to (customer pickup or destination). */
  target: LatLng;
  /** Customer → human "الحريف" icon; destination → red pin. Default 'customer'. */
  targetKind?: 'customer' | 'destination';
  /** Label under the person icon (e.g. "الحريف"). */
  label?: string;
  /** Heading in degrees (0 = north) to rotate the taxi. */
  heading?: number | null;
  /** Camera follows the taxi when true. */
  follow?: boolean;
  /** Pulse-highlight the taxi (e.g. on arrival). */
  highlight?: boolean;
  onEta?: (minutes: number | null) => void;
  onDistance?: (km: number | null) => void;
  className?: string;
}

const ROUTE_THROTTLE_MS = 3000;
const GLIDE_MS = 1600;

/**
 * Uber/Bolt-style live tracking map. Renders a rotating yellow taxi that glides
 * smoothly between position updates, a human/destination target marker, and a
 * blue driving route with live ETA + distance. Markers are created once and only
 * their coordinates/rotation are updated (no re-creation, no jumps).
 */
export function LiveTripMap({
  driver,
  target,
  targetKind = 'customer',
  label,
  heading,
  follow = false,
  highlight = false,
  onEta,
  onDistance,
  className,
}: LiveTripMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const taxi = useRef<L.Marker | null>(null);
  const targetMarker = useRef<L.Marker | null>(null);
  const routeLine = useRef<L.Polyline | null>(null);

  const onEtaRef = useRef(onEta);
  onEtaRef.current = onEta;
  const onDistanceRef = useRef(onDistance);
  onDistanceRef.current = onDistance;

  // Glide animation state.
  const anim = useRef<{ from: LatLng; to: LatLng; start: number; raf: number } | null>(null);
  const shown = useRef<LatLng | null>(null);
  const lastRoute = useRef(0);
  const followRef = useRef(follow);
  followRef.current = follow;

  // Init map once.
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: false }).setView(
      [target.lat, target.lng],
      15,
    );
    osmTileLayer().addTo(m);
    map.current = m;
    setTimeout(() => m.invalidateSize(), 0);
    return () => {
      if (anim.current) cancelAnimationFrame(anim.current.raf);
      m.remove();
      map.current = null;
      taxi.current = null;
      targetMarker.current = null;
      routeLine.current = null;
      shown.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Target marker (person or destination pin) — created once, position updated.
  const targetLat = target.lat;
  const targetLng = target.lng;
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const icon = targetKind === 'destination' ? destinationPinIcon() : personIcon(label);
    if (!targetMarker.current) {
      targetMarker.current = L.marker([targetLat, targetLng], { icon }).addTo(m);
    } else {
      targetMarker.current.setIcon(icon);
      targetMarker.current.setLatLng([targetLat, targetLng]);
    }
  }, [targetLat, targetLng, targetKind, label]);

  // Rotate + highlight the taxi via its DOM element (no icon re-creation).
  function applyTaxiVisual() {
    const elm = taxi.current?.getElement();
    if (!elm) return;
    const rotor = elm.querySelector<HTMLElement>('.tg-taxi-rotor');
    if (rotor && heading != null) rotor.style.transform = `rotate(${heading}deg)`;
    elm.classList.toggle('tg-highlight', highlight);
  }

  // Smoothly move the taxi to a new position.
  function glideTo(to: LatLng) {
    const m = map.current;
    if (!m) return;
    if (!taxi.current) {
      taxi.current = L.marker([to.lat, to.lng], { icon: taxiIcon(), zIndexOffset: 1000 }).addTo(m);
      shown.current = to;
      applyTaxiVisual();
      if (followRef.current) m.setView([to.lat, to.lng], m.getZoom(), { animate: false });
      return;
    }
    const from = shown.current ?? to;
    if (anim.current) cancelAnimationFrame(anim.current.raf);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / GLIDE_MS);
      const lat = from.lat + (to.lat - from.lat) * t;
      const lng = from.lng + (to.lng - from.lng) * t;
      taxi.current?.setLatLng([lat, lng]);
      shown.current = { lat, lng };
      if (followRef.current) map.current?.panTo([lat, lng], { animate: true, duration: 0.3 });
      if (t < 1) {
        anim.current = { from, to, start, raf: requestAnimationFrame(step) };
      } else {
        anim.current = null;
      }
    };
    anim.current = { from, to, start, raf: requestAnimationFrame(step) };
    applyTaxiVisual();
  }

  const driverLat = driver?.lat;
  const driverLng = driver?.lng;
  useEffect(() => {
    if (driverLat === undefined || driverLng === undefined) return;
    glideTo({ lat: driverLat, lng: driverLng });
    applyTaxiVisual();

    // Recompute the blue route + ETA/distance, throttled to spare OSRM.
    const now = Date.now();
    if (now - lastRoute.current < ROUTE_THROTTLE_MS) return;
    lastRoute.current = now;
    let active = true;
    void routeBetween({ lat: driverLat, lng: driverLng }, { lat: targetLat, lng: targetLng }).then(
      (route) => {
        const m = map.current;
        if (!active || !route || !m) return;
        if (routeLine.current) routeLine.current.remove();
        routeLine.current = L.polyline(route.coordinates, {
          color: ROUTE_COLOR,
          weight: 6,
          opacity: 0.9,
          lineJoin: 'round',
        }).addTo(m);
        onEtaRef.current?.(Math.round(route.durationMin));
        onDistanceRef.current?.(route.distanceKm);
      },
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverLat, driverLng, targetLat, targetLng]);

  // React to heading / highlight changes without moving the marker.
  useEffect(() => {
    applyTaxiVisual();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heading, highlight]);

  return <div ref={el} className={cn('overflow-hidden rounded-2xl', className)} />;
}
