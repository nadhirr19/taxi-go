import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { FullScreenLoader } from '@/components/ui/FullScreenLoader';
import { ROUTES, roleHome } from '@/config/routes';
import { authDebug } from '@/services/authDebug';

/**
 * Route guards enforcing complete role isolation AND account-status gating.
 * A signed-in user can only ever reach their own app; anyone landing on another
 * role's routes is bounced to their own home, guests are sent to the relevant
 * login, and any non-active account is signed out.
 */

export function CustomerRoute() {
  const { status, user, signOut } = useAuth();
  const location = useLocation();

  const blocked = Boolean(user) && user!.status !== 'active';
  useEffect(() => {
    if (blocked) {
      authDebug('guard.blocked', { app: 'customer', status: user?.status });
      void signOut();
    }
  }, [blocked, signOut, user?.status]);

  if (status === 'loading') return <FullScreenLoader />;
  if (!user || blocked) {
    return <Navigate to={ROUTES.customer.login} replace state={{ from: location }} />;
  }
  if (user.role !== 'customer') return <Navigate to={roleHome(user.role)} replace />;
  return <Outlet />;
}

export function DriverRoute() {
  const { status, user, signOut } = useAuth();
  const location = useLocation();

  const blocked = Boolean(user) && user!.status !== 'active';
  useEffect(() => {
    if (blocked) {
      authDebug('guard.blocked', { app: 'driver', status: user?.status });
      void signOut();
    }
  }, [blocked, signOut, user?.status]);

  if (status === 'loading') return <FullScreenLoader />;
  if (!user || blocked) {
    return <Navigate to={ROUTES.driver.login} replace state={{ from: location }} />;
  }
  if (user.role !== 'driver') return <Navigate to={roleHome(user.role)} replace />;
  return <Outlet />;
}

/**
 * Admin guard. Admins are provisioned manually and verified by role + status.
 * A non-admin (or non-active) user who somehow reaches an admin route is signed
 * out immediately.
 */
export function AdminRoute() {
  const { status, user, signOut } = useAuth();

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const allowed = isAdmin && user?.status === 'active';

  useEffect(() => {
    if (status !== 'loading' && user && !allowed) {
      authDebug('guard.adminReject', { role: user.role, status: user.status });
      void signOut();
    }
  }, [status, user, allowed, signOut]);

  if (status === 'loading') return <FullScreenLoader />;
  if (!user || !allowed) return <Navigate to={ROUTES.admin.login} replace />;
  return <Outlet />;
}
