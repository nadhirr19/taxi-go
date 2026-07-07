import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  driverAdminService,
  type OnboardDriverInput,
} from '@/features/admin/services/driverAdminService';

const driversKey = ['admin', 'drivers'] as const;

export function useAdminDrivers() {
  return useQuery({ queryKey: driversKey, queryFn: () => driverAdminService.list() });
}

function useDriverAction<TVars>(fn: (vars: TVars) => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: driversKey }),
  });
}

export function useApproveDriver() {
  return useDriverAction((id: string) => driverAdminService.approve(id));
}
export function useRejectDriver() {
  return useDriverAction((vars: { id: string; reason: string }) =>
    driverAdminService.reject(vars.id, vars.reason),
  );
}
export function useSuspendDriver() {
  return useDriverAction((vars: { id: string; reason: string }) =>
    driverAdminService.suspend(vars.id, vars.reason),
  );
}
export function useReactivateDriver() {
  return useDriverAction((id: string) => driverAdminService.reactivate(id));
}
export function useOnboardDriver() {
  return useDriverAction((input: OnboardDriverInput) => driverAdminService.onboard(input));
}
