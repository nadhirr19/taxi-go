-- ==========================================================
-- Taxi Go — Migration 0017
-- Remove a stale request_ride overload.
--
-- request_ride was re-created with a new arity in 0014 (adding p_passenger_count
-- with a DEFAULT). Because the argument list changed, `create or replace` did
-- NOT replace the previous 7-argument version — it left a second overload behind.
-- Two overloads where one has a defaulted trailing argument can make PostgREST
-- fail to choose a candidate (PGRST203) for calls that omit passenger_count.
--
-- Keep ONLY the current 8-argument version (with p_passenger_count). This does
-- not change behavior for the app (which always sends 8 args); it just removes
-- the ambiguity. Existing migrations are left untouched.
-- ==========================================================

drop function if exists public.request_ride(
  double precision, double precision, double precision, double precision,
  numeric, numeric, text
);
