import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/** A simple colored dot marker (avoids bundler issues with Leaflet's PNG icons). */
export function dotIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: 'tg-marker',
    html:
      `<span style="display:block;width:16px;height:16px;border-radius:9999px;` +
      `background:${color};border:2px solid #121212;` +
      `box-shadow:0 0 0 3px rgba(255,255,255,.7)"></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

/** OpenStreetMap raster tiles. */
export function osmTileLayer(): L.TileLayer {
  return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  });
}

export const MARKER_COLORS = {
  pickup: '#2ECC71',
  driver: '#FFC107',
  destination: '#FF3B30',
} as const;

/** Uber/Bolt-style route color. */
export const ROUTE_COLOR = '#2F80FF';

let stylesInjected = false;
function injectStyles(): void {
  if (stylesInjected || typeof document === 'undefined') return;
  stylesInjected = true;
  const style = document.createElement('style');
  style.textContent = `
    .tg-taxi-rotor{transition:transform .4s linear;transform-origin:50% 50%;will-change:transform}
    .tg-taxi.tg-highlight .tg-taxi-badge{animation:tgPulse 1s ease-out infinite}
    @keyframes tgPulse{0%{box-shadow:0 0 0 0 rgba(255,193,7,.7)}100%{box-shadow:0 0 0 16px rgba(255,193,7,0)}}
  `;
  document.head.appendChild(style);
}

/** Professional yellow taxi marker. The inner .tg-taxi-rotor is rotated by heading. */
export function taxiIcon(): L.DivIcon {
  injectStyles();
  return L.divIcon({
    className: 'tg-taxi',
    html:
      `<div class="tg-taxi-badge" style="width:40px;height:40px;border-radius:9999px;background:#fff;` +
      `border:2px solid #121212;display:grid;place-items:center;box-shadow:0 2px 6px rgba(0,0,0,.3)">` +
      `<div class="tg-taxi-rotor" style="width:26px;height:26px">` +
      `<svg viewBox="0 0 24 24" width="26" height="26" fill="#FFC107" stroke="#121212" stroke-width="1">` +
      `<path d="M12 2l4 6h-8z"/><rect x="5" y="8" width="14" height="9" rx="2"/>` +
      `<circle cx="8.5" cy="18" r="1.6"/><circle cx="15.5" cy="18" r="1.6"/></svg>` +
      `</div></div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

/** Human/customer marker with a label underneath. */
export function personIcon(label?: string): L.DivIcon {
  const text = label
    ? `<div style="margin-top:2px;font-size:11px;font-weight:700;color:#121212;` +
      `background:rgba(255,255,255,.85);padding:1px 6px;border-radius:8px;white-space:nowrap">${label}</div>`
    : '';
  return L.divIcon({
    className: 'tg-person',
    html:
      `<div style="display:flex;flex-direction:column;align-items:center">` +
      `<div style="width:30px;height:30px;border-radius:9999px;background:#121212;` +
      `display:grid;place-items:center;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.35)">` +
      `<svg viewBox="0 0 24 24" width="18" height="18" fill="#FFC107">` +
      `<circle cx="12" cy="7" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8z"/></svg>` +
      `</div>${text}</div>`,
    iconSize: [80, 48],
    iconAnchor: [40, 30],
  });
}

/** Modern red destination pin. */
export function destinationPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'tg-dest',
    html:
      `<svg viewBox="0 0 24 24" width="34" height="34" fill="${MARKER_COLORS.destination}" ` +
      `stroke="#fff" stroke-width="1.5" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))">` +
      `<path d="M12 2C8 2 5 5 5 9c0 5 7 13 7 13s7-8 7-13c0-4-3-7-7-7z"/><circle cx="12" cy="9" r="2.5" fill="#fff"/></svg>`,
    iconSize: [34, 34],
    iconAnchor: [17, 32],
  });
}

export { L };
