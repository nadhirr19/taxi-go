import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useMyDriver } from '@/features/driver/hooks/useDriver';
import { FullScreenLoader } from '@/components/ui/FullScreenLoader';
import { ROUTES } from '@/config/routes';

/**
 * Gates the driver dashboard: only approved, non-suspended drivers may enter.
 * Everyone else is sent to the pending/rejected screen.
 */
export function DriverApprovalGate() {
  const { user } = useAuth();
  const driver = useMyDriver(user?.id);

  if (driver.isLoading) return <FullScreenLoader />;

  const approved = driver.data?.approval === 'approved';
  const suspended = driver.data?.status === 'suspended';
  if (!approved || suspended) return <Navigate to={ROUTES.driver.pending} replace />;

  return <Outlet />;
}
