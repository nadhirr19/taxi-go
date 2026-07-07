# Taxi Go — Version 1 (Kelibia)

Production PWA for a fixed-price taxi platform. Version 1 ships three apps —
**Customer**, **Driver**, and **Admin** — for the city of Kelibia, Tunisia.
Cash payment only; the architecture is prepared for future online payment,
extra cities, and a Super Admin dashboard without refactoring.

## Stack
React 18 · Vite · TypeScript · TailwindCSS · Framer Motion · React Router ·
React Query · Supabase · vite-plugin-pwa

## Getting started
```bash
npm install
cp .env.example .env      # fill in your Supabase URL + anon key
npm run dev
```

## Scripts
| Command            | Purpose                          |
|--------------------|----------------------------------|
| `npm run dev`      | Start the dev server             |
| `npm run build`    | Typecheck + production build      |
| `npm run preview`  | Preview the production build      |
| `npm run lint`     | ESLint                            |
| `npm run format`   | Prettier                         |
| `npm run typecheck`| TypeScript, no emit               |

## Structure
```
src/
  components/ui   Reusable design-system components (Button, Card, …)
  config          env, routes, query client
  contexts        Theme, Auth providers
  i18n            Locale provider + dictionaries (Arabic default, RTL)
  hooks           Shared hooks (useAuth)
  layouts         Page shells (Screen)
  pages           customer / driver / admin / shared screens
  routes          Route tree + ProtectedRoute guard
  services        Supabase client + auth service
  types           Domain + database types
  utils           Small helpers (cn)
database/         SQL schema (built in the database phase)
```

## Phase 1 scope
Project foundation: tooling, design system (tokens, dark mode, RTL), routing
with role guards, and the authentication architecture wired to Supabase.

## Phase 2 scope (this build)
- **Database**: `database/migrations/` — profiles, customers, favorite_places,
  signup trigger (auto-creates profile + customer on sign-up), full RLS, and a
  guard preventing clients from changing their own role/status. Validated
  against PostgreSQL 16.
- **Auth**: phone SMS-OTP flow (send code → verify), admin email/password,
  Continue as Guest, session persistence, role resolution from `app_metadata`,
  role-guarded routes, and inline sign-in gating for guest users.
- **Customer app**: bottom-tab shell with Home (real device GPS + Kelibia
  service-area check), Favorites (full CRUD against Supabase), Activity (empty
  state until rides exist), Profile (edit name; reliability / ride count /
  member-since), and Settings (language, theme, sign-out).

### Apply the database
```bash
# with the Supabase CLI, from the project root
supabase db push
# or paste database/migrations/*.sql into the SQL editor in order
```
Configure an SMS provider in Supabase Auth for phone sign-in. To grant an
admin role, set it server-side (clients cannot self-escalate):
```sql
update auth.users set raw_app_meta_data =
  raw_app_meta_data || '{"role":"admin"}' where email = 'you@example.com';
update public.profiles set role = 'admin' where id = '<that user id>'; -- as service role
```

## Phase 3 scope (fixed pricing)
- **Database** (`0003_pricing.sql`): `areas` (zones), `routes` with editable
  `day_price` / `night_price`, `route_price_history` audit, an `is_admin()`
  helper, an `is_night()` function (06:00–19:59 day / else night, Africa/Tunis),
  and a server-authoritative `current_fare(from,to)` that returns the correct
  price for the current server time and matches a pair in either direction.
  Admin-only RLS on writes; public read. Seeded with starter Kelibia zones and
  fares. Validated against PostgreSQL 16 (fare symmetry, day/night, admin-only
  writes, audit trigger).
- **Customer**: zone-based pickup/destination selection on Home with a live
  fixed-price preview and a day/night badge, pulled from the server (never
  computed client-side). Request button enables once a fare and in-area
  location exist.
- **Admin**: sidebar layout + Price Management screen — list routes, edit
  day/night prices inline (audited), add/delete routes, and add zones. Nothing
  is hardcoded; every price is editable here.

## Automatic dispatch & chat
- **Nearest-driver dispatch** (`0008_dispatch.sql`, validated): requesting a
  ride offers it to the nearest approved + online + free driver (great-circle
  distance from GPS). If the driver rejects or the offer times out, it advances
  to the next nearest driver automatically, until one accepts or none remain
  (the customer is told when none are available). Drivers accept/reject offers
  from their home screen; the customer's ride screen drives the timeout advance.
- **Realtime chat** (`0009_chat.sql`, validated): a ride-scoped conversation
  between the customer and their assigned driver — realtime messages, history,
  timestamps, delivered/read receipts, unread badges, a typing indicator
  (Realtime broadcast), emoji, and image upload to the `chat-images` bucket.
  RLS restricts each conversation to its two participants; only participants can
  send (role is derived server-side and can't be spoofed).
- **Admin chat moderation** (`/admin/chats`): admins can browse every
  conversation, search/filter, view images, delete messages, and archive
  threads — view-and-moderate only.

## Payments, live stats & tracking
- **Cash only.** Drivers collect fares directly from customers; on completion
  the customer sees "طريقة الدفع: نقداً" / "تم الدفع نقداً". There is no wallet,
  balance, recharge, or online payment (removed in `0010_remove_wallets.sql`).
- **Admin dashboard** reads a single admin-only `admin_dashboard_stats()`
  function: customers, drivers, pending approvals, online drivers, active /
  completed / cancelled rides, total & today revenue, driver earnings, and
  average fare.
- **Live tracking**: on the customer's ride screen the driver's marker updates
  every few seconds (polling `ride_driver_public`), and a driving route + live
  ETA are recomputed from the driver's position toward the pickup (then the
  destination once the trip starts).

## Auth & role architecture
Three fully separated apps with isolated path spaces and route guards:
- **Customer** (`/`, `/login`, `/register`, `/home`, `/rides/:id`, `/history`,
  `/favorites`, `/profile`, `/settings`) — email/password auth, no guest mode.
- **Driver** (`/driver/login`, `/driver/register`, `/driver/pending`,
  `/driver/home`, `/driver/trips`, `/driver/earnings`) — email/password auth,
  document upload at registration, and an approval gate: a driver stays on the
  "under review" screen until an admin approves them.
- **Admin** (`/admin/login`, `/admin/dashboard`, `/admin/drivers`,
  `/admin/customers`, `/admin/pricing`) — email/password only, no registration.
  The `AdminRoute` guard verifies `role == admin` and signs out anyone who
  isn't. Admin accounts are provisioned manually in Supabase; promote once with
  `update public.profiles set role='admin' where id='<uuid>';`.

Roles live in `profiles.role` and are resolved from the database (never from
client-controlled metadata), so `CustomerRoute` / `DriverRoute` / `AdminRoute`
can trust them. Driver moderation runs through audited, admin-only RPCs
(`admin_approve_driver`, `admin_reject_driver`, `admin_suspend_driver`,
`admin_reactivate_driver`) that write to `approval_logs` and notify the driver.
Every one of these was validated against PostgreSQL 16.

## Booking — OpenStreetMap destination + distance pricing
- **No guest mode.** An account is required before requesting a taxi.
- **No static destination list.** The customer's current location is the
  pickup; the destination is chosen on OpenStreetMap (Nominatim search or tapping the
  map). A driving route is drawn and its real distance and ETA are shown.
- **Distance-based fare** (`0005_distance_pricing.sql`, validated on Postgres):
  an admin-editable `pricing_config` (base fare, per-km, per-minute, minimum
  fare, night multiplier) drives a server `quote_fare(distance, duration)`
  function. `request_ride` now takes pickup/destination coordinates plus the
  measured distance/duration and computes the authoritative fare server-side.
  The admin Price Management screen edits this formula directly.

## Phase 4 scope (ride lifecycle, driver app, maps, admin)
- **Database** (`0004_rides.sql`, validated on PostgreSQL 16): `drivers`
  (auto-assigned public id `TX-0001`, approval, presence, rating, GPS), `rides`
  (fare snapshot, day/night, status), `ride_status_history`, `ride_locations`
  (GPS breadcrumbs), and `notifications`. The full state machine lives in
  `SECURITY DEFINER` functions — `request_ride`, `accept_ride`, `driver_arrived`,
  `start_ride`, `complete_ride`, `cancel_ride`, `set_driver_online`,
  `set_driver_location`, `rate_ride`, `ride_driver_public` — so the client never
  writes ride rows, prices, or status. RLS: customers see only their own rides,
  drivers see assigned + open searching rides, admins see all. Customers can
  never read driver personal data (only a privacy-safe public projection).
  Realtime is enabled for `rides` and `notifications`.
- **Customer**: request a ride from Home, a live ride-status screen (realtime
  status, driver card, live OSM map, cancel, rate), notifications, and real ride
  history.
- **Driver app**: approval gate, online/offline presence, GPS broadcast,
  incoming request list with accept, and the arrived → start → complete (cash
  confirm) controls plus trip history.
- **Admin**: driver management (list, approve/reject, suspend, onboard) and the
  existing price management, in one dashboard.
- **Payments**: cash. `complete_ride` marks the ride `paid` when the driver
  confirms cash received. The schema leaves room for online payment later
  without touching the ride flow.
- **Maps**: OpenStreetMap via Leaflet (`src/services/osm.ts` + `src/services/leaflet.ts` +
  `MapView`), with a graceful coordinate fallback when no key is set.

## Supabase setup
1. Create a Supabase project and copy the URL + anon key into `.env`.
2. Apply migrations in order (SQL editor or `supabase db push`):
   `0001_auth_foundation` → `0002_favorite_places` → `0003_pricing` →
   `0004_rides` → `0005_distance_pricing` → `0006_auth_roles` →
   `0007_wallets_stats` → `0008_dispatch` → `0009_chat` → `0010_remove_wallets`.
3. **Storage**: create private buckets `driver-documents` (driver uploads) and
   `chat-images` (in-chat images). RLS on the related tables restricts access to
   the owning users + admins.
3. **Auth**: enable Phone (SMS) sign-in and configure an SMS provider.
4. **Realtime**: the migration adds `rides` and `notifications` to the
   `supabase_realtime` publication automatically.
5. **Edge Function** (driver onboarding needs the service role to elevate a
   user to `driver`): `supabase functions deploy admin-onboard-driver`. It
   verifies the caller is an admin before doing anything privileged.
6. **First admin**: promote a user once from the SQL editor (service role):
   `update public.profiles set role = 'admin' where id = '<user-uuid>';`
   (the app blocks self-promotion by design).

## Maps (OpenStreetMap)
Maps use OpenStreetMap via Leaflet, Nominatim for address search, and OSRM for
routing/ETA. There is no API key, provider setting, or Google Cloud billing —
it works out of the box.

## Deployment
Static SPA build (`npm run build` → `dist/`). Configs included:
- **Vercel**: `vercel.json` (Vite preset + SPA rewrite). Import the repo, add
  the `VITE_*` env vars, deploy.
- **Netlify**: `netlify.toml` + `public/_redirects` (SPA fallback). Set the
  same env vars in the site settings.
Set every `VITE_*` variable from `.env.example` in the host's environment.

## Notes
- Set the icon PNGs referenced in the PWA manifest under `public/icons/`
  (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`).
- Phone sign-in requires an SMS provider configured in Supabase Auth.
- Prices, fares, day/night selection, and every ride state transition are
  computed server-side; the client is never trusted with them.
