import { createContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { authService } from '@/services/authService';
import type { AuthState, AuthUser } from '@/types/auth';

interface AuthContextValue extends AuthState {
  signInWithEmailPassword: (email: string, password: string) => Promise<void>;
  signUpCustomer: typeof authService.signUpCustomer;
  signUpDriver: typeof authService.signUpDriver;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export { AuthContext };

/**
 * Authentication provider. Resolves the signed-in user's role from the
 * `profiles` table (not client-controlled metadata) so route guards can trust
 * it. Keeps a single source of truth for auth state across the three apps.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthState['status']>('loading');
  const active = useRef(true);

  useEffect(() => {
    active.current = true;

    async function resolve(session: Parameters<Parameters<typeof authService.onAuthStateChange>[0]>[0]) {
      const mapped = await authService.buildAuthUser(session);
      if (!active.current) return;
      setUser(mapped);
      setStatus(mapped ? 'authenticated' : 'guest');
    }

    authService
      .getSession()
      .then(resolve)
      .catch(() => {
        if (!active.current) return;
        setUser(null);
        setStatus('guest');
      });

    const unsubscribe = authService.onAuthStateChange((session) => {
      void resolve(session);
    });

    return () => {
      active.current = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      signInWithEmailPassword: authService.signInWithEmailPassword,
      signUpCustomer: authService.signUpCustomer,
      signUpDriver: authService.signUpDriver,
      signOut: authService.signOut,
    }),
    [status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
