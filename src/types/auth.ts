/**
 * Auth and role types.
 *
 * Version 1 ships three apps: customer, driver, admin. The architecture
 * reserves `super_admin` so it can be added later without refactoring the
 * role model or route guards.
 */

export type UserRole = 'customer' | 'driver' | 'admin' | 'super_admin';

export const USER_ROLES: readonly UserRole[] = [
  'customer',
  'driver',
  'admin',
  'super_admin',
];

/** Account-level status from `profiles.status` (not driver work-approval). */
export type AccountStatus = 'active' | 'pending' | 'suspended' | 'blocked';

/**
 * The app-level view of the authenticated user. Deliberately does NOT
 * expose raw Supabase session internals to feature code.
 */
export interface AuthUser {
  id: string;
  role: UserRole;
  status: AccountStatus;
  phone: string | null;
  email: string | null;
}

export type AuthStatus = 'loading' | 'authenticated' | 'guest';

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
}
