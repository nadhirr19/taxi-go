# Changelog — Live Driver & Customer Tracking (Uber/Bolt-style)

This release upgrades the in-ride tracking experience only. No database schema,
authentication, booking, dispatch, commission, approval, admin, scheduled rides,
or notification logic was changed. All 25 migrations are unchanged.

## Implemented features
- **Realtime driver location** over an ephemeral Supabase Realtime broadcast
  channel (`ride-loc:{rideId}`) — instant, not RLS-gated, no polling. The durable
  location is still written to `drivers` every 2s for Active Ride Recovery.
- **Driver map** shows the customer as a **human icon labelled "الحريف"** and the
  taxi as a **rotating yellow taxi SVG**; camera follows the taxi.
- **Customer map** shows the **yellow taxi gliding in realtime** toward them with a
  **blue Uber/Bolt-style route**, plus a **driver info card**: name, rating, car
  (colour + type), plate number, live ETA and distance remaining.
- **Smooth interpolation** — the taxi marker glides between fixes via
  `requestAnimationFrame` (never jumps); **rotation follows driving direction**
  (device heading, or bearing derived from movement).
- **Automatic arrival** within **30 m**: ride → `driver_arrived`, customer gets a
  notification, an **arrival chime** plays (Web Audio, no asset), and the taxi
  marker **pulse-highlights**.
- **Automatic hand-off** — when the taxi moves **> 80 m** from pickup the ride
  becomes `in_progress`, the pickup marker is replaced by the **red destination
  pin**, and the route switches **taxi → destination**.
- **Automatic completion** within **30 m** of the destination: ride → `completed`,
  payment + rating screen shown, route removed.
- **Performance** — markers are created once and only their coordinates/rotation
  are updated; the OSRM route recompute is throttled to ~3s; a single GPS watcher
  is used per active ride (no duplicate listeners or subscriptions).

## Tunable config (`src/config/rideAutomation.ts`)
- `PICKUP_RADIUS_METERS = 30`, `DESTINATION_RADIUS_METERS = 30`
- `START_DISTANCE_METERS = 80` (was 50), `START_SPEED_KMH = 8`
- `LOCATION_BROADCAST_MS = 2000` (was 8000)

## Modified / added files
- `src/services/leaflet.ts` — added `ROUTE_COLOR`, `taxiIcon()`, `personIcon(label)`,
  `destinationPinIcon()`, and injected rotation/highlight CSS.
- `src/services/realtime.ts` — added `LivePosition`, `createLocationBroadcaster()`,
  `subscribeToDriverLocation()`.
- `src/config/rideAutomation.ts` — 2-second updates; 80 m start distance.
- `src/features/driver/hooks/useRideAutomation.ts` — broadcasts live position +
  heading each fix, exposes `position`, closes the channel on cleanup (single watch).
- `src/pages/shared/LiveTripMap.tsx` — rewritten: taxi/person/destination icons,
  glide interpolation, heading rotation, camera-follow, blue route, ETA + distance.
- `src/utils/sound.ts` — new `playArrivalSound()` (Web Audio chime).
- `src/pages/customer/CustomerRideStatusPage.tsx` — realtime driver location, driver
  info card, pickup→destination target switch, arrival sound + taxi highlight.
- `src/pages/driver/DriverActiveRidePage.tsx` — uses the automation `position`, live
  map with "الحريف" person marker (pickup) or red pin (destination), camera-follow.
- `src/i18n/locales/ar.ts`, `src/i18n/locales/fr.ts` — added `customer.yourTaxi`
  and `driverApp.customerLabel` ("الحريف" / "Client"). Locale parity: 443 / 443.

## Verification
- `npm run build` (tsc + vite): **passes**.
- `npm run lint` (eslint, max-warnings 0): **passes**.
- Locale AR/FR key parity: **443 / 443**.
- Database: unchanged (25 migrations); existing ride lifecycle + commission intact.
