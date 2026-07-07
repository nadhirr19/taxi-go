import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pricingService, type RouteInput } from '@/features/customer/services/pricingService';
import { pricingKeys } from '@/features/customer/hooks/usePricing';

export function useRoutes() {
  return useQuery({
    queryKey: pricingKeys.routes,
    queryFn: () => pricingService.listRoutes(),
  });
}

function useInvalidatePricing() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: pricingKeys.routes });
    void qc.invalidateQueries({ queryKey: pricingKeys.areas });
    void qc.invalidateQueries({ queryKey: ['fare'] });
  };
}

export function useCreateRoute() {
  const invalidate = useInvalidatePricing();
  return useMutation({
    mutationFn: (input: RouteInput) => pricingService.createRoute(input),
    onSuccess: invalidate,
  });
}

export function useUpdateRoutePrices() {
  const invalidate = useInvalidatePricing();
  return useMutation({
    mutationFn: (vars: { id: string; dayPrice: number; nightPrice: number }) =>
      pricingService.updateRoutePrices(vars.id, vars.dayPrice, vars.nightPrice),
    onSuccess: invalidate,
  });
}

export function useDeleteRoute() {
  const invalidate = useInvalidatePricing();
  return useMutation({
    mutationFn: (id: string) => pricingService.deleteRoute(id),
    onSuccess: invalidate,
  });
}

export function useCreateArea() {
  const invalidate = useInvalidatePricing();
  return useMutation({
    mutationFn: (name: string) => pricingService.createArea(name),
    onSuccess: invalidate,
  });
}
