import { createClient } from '@supabase/supabase-js';
import { env } from '@/config/env';
import type { Database } from '@/types/database';

/**
 * Single Supabase client for the whole app.
 *
 * Uses the public anon key only — all privileged access is enforced by
 * Row Level Security on the server. The client never holds a service-role
 * key. Session persistence and token refresh are handled by supabase-js.
 */
export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
