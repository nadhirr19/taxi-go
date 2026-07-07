import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';
import { authDebug } from '@/services/authDebug';
import type { AccountStatus, AuthUser, UserRole } from '@/types/auth';
import { USER_ROLES } from '@/types/auth';

const ACCOUNT_STATUSES: readonly AccountStatus[] = ['active', 'pending', 'suspended', 'blocked'];

interface Profile {
  role: UserRole;
  status: AccountStatus;
}

/**
 * Load a user's role AND status from the `profiles` table — the single source
 * of truth for routing and access. RLS lets a user read only their own row.
 *
 * We do NOT silently fall back to a role: mis-defaulting to 'customer' is what
 * previously sent authenticated drivers to the wrong app. If the row can't be
 * read we log the real reason and return null so the caller treats the session
 * as unresolved (guest) instead of guessing a role. One retry absorbs transient
 * read failures right after sign-in.
 */
async function fetchProfile(userId: string): Promise<Profile | null> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, role, status')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      authDebug('fetchProfile.error', { userId, attempt, message: error.message });
      if (attempt === 2) return null;
      continue;
    }
    if (!data) {
      authDebug('fetchProfile.missingRow', { userId, attempt });
      if (attempt === 2) return null;
      continue;
    }

    const role = (USER_ROLES as readonly string[]).includes(data.role)
      ? (data.role as UserRole)
      : 'customer';
    const status = (ACCOUNT_STATUSES as readonly string[]).includes(data.status)
      ? (data.status as AccountStatus)
      : 'active';

    authDebug('fetchProfile.ok', { profileId: data.id, role, status });
    return { role, status };
  }
  return null;
}

async function buildAuthUser(session: Session | null): Promise<AuthUser | null> {
  const user = session?.user;
  authDebug('buildAuthUser.session', {
    hasSession: Boolean(session),
    userId: user?.id,
    email: user?.email,
  });
  if (!user) return null;

  const profile = await fetchProfile(user.id);
  if (!profile) {
    authDebug('buildAuthUser.noProfile', { userId: user.id });
    return null;
  }

  const authUser: AuthUser = {
    id: user.id,
    role: profile.role,
    status: profile.status,
    phone: user.phone ?? null,
    email: user.email ?? null,
  };
  authDebug('buildAuthUser.resolved', authUser);
  return authUser;
}

export interface CustomerSignUpInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface DriverSignUpInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
}

export const authService = {
  async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      authDebug('getSession.error', { message: error.message });
      throw error;
    }
    authDebug('getSession.ok', { hasSession: Boolean(data.session), userId: data.session?.user?.id });
    return data.session;
  },

  buildAuthUser,

  /**
   * Resolve the freshly authenticated user (id + email + role + status) directly
   * from the server. Login pages call this AFTER sign-in and redirect using
   * ONLY the returned role — never a per-page hard-coded destination.
   */
  async resolveCurrentUser(): Promise<AuthUser | null> {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      authDebug('getUser.error', { message: error.message });
      return null;
    }
    const user = data.user;
    authDebug('getUser.ok', { userId: user?.id, email: user?.email });
    if (!user) return null;

    const profile = await fetchProfile(user.id);
    if (!profile) return null;

    const authUser: AuthUser = {
      id: user.id,
      role: profile.role,
      status: profile.status,
      phone: user.phone ?? null,
      email: user.email ?? null,
    };
    authDebug('resolveCurrentUser.resolved', authUser);
    return authUser;
  },

  onAuthStateChange(callback: (session: Session | null) => void) {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      authDebug('onAuthStateChange', { event, userId: session?.user?.id });
      callback(session);
    });
    return () => data.subscription.unsubscribe();
  },

  /** Sign in. Throws the ACTUAL Supabase error so callers can surface it. */
  async signInWithEmailPassword(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      authDebug('signIn.error', { email, message: error.message, status: error.status });
      throw error;
    }
    authDebug('signIn.ok', { userId: data.user?.id, email: data.user?.email });
  },

  /** Customer self-registration. The signup trigger creates their profile row. */
  async signUpCustomer(input: CustomerSignUpInput) {
    const { error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { first_name: input.firstName, last_name: input.lastName } },
    });
    if (error) {
      authDebug('signUpCustomer.error', { message: error.message });
      throw error;
    }
  },

  /**
   * Driver self-registration. Passing role=driver in metadata makes the signup
   * trigger create a driver profile in `pending` state — the driver still needs
   * admin approval before they can work.
   */
  async signUpDriver(input: DriverSignUpInput) {
    const { error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          role: 'driver',
          first_name: input.firstName,
          last_name: input.lastName,
          phone: input.phone,
        },
      },
    });
    if (error) {
      authDebug('signUpDriver.error', { message: error.message });
      throw error;
    }
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};
