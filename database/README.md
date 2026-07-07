# Database

Supabase schema (SQL migrations, RLS policies, functions, triggers, seed data)
lives here. It is defined and generated in the **database phase**, not Phase 1.

Once the schema exists, regenerate the typed client so every query is type-safe:

```bash
npx supabase gen types typescript --project-id <ref> > ../src/types/database.ts
```

Version 1 scope (Kelibia only): users, customers, drivers, vehicles,
driver_documents, areas, routes, fixed_prices (day/night), rides,
ride_tracking, ride_status_history, ride_ratings, ride_cancellations,
commissions, payments, notifications, complaints, penalties, warnings,
application_settings, audit_logs.
