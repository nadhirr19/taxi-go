/**
 * TEMPORARY auth debugging.
 *
 * Logs the full authentication + routing chain (user id, email, session, profile
 * id, role, status, redirect destination) and every Supabase error message.
 * Toggle off by setting VITE_DEBUG_AUTH="false" once the issue is confirmed
 * fixed, then this module can be deleted.
 */
const ENABLED = import.meta.env.VITE_DEBUG_AUTH !== 'false';

export function authDebug(label: string, data?: unknown): void {
  if (!ENABLED) return;
  console.log(`[auth] ${label}`, data ?? {});
}
