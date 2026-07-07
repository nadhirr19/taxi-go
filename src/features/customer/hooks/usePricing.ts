import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pricingService } from '@/features/customer/services/pricingService';
import {
  pricingConfigService,
  type PricingConfigPatch,
} from '@/features/customer/services/pricingConfigService';

export const pricingKeys = {
  areas: ['areas'] as const,
  routes: ['routes'] as const,
  config: ['pricing-config'] as const,
  quote: (km: number, min: number) => ['quote', km, min] as const,
};

export function useAreas() {
  return useQuery({
    queryKey: pricingKeys.areas,
    queryFn: () => pricingService.listAreas(),
    staleTime: 5 * 60_000,
  });
}

/** Admin-editable pricing formula. */
export function usePricingConfig() {
  return useQuery({
    queryKey: pricingKeys.config,
    queryFn: () => pricingConfigService.get(),
    staleTime: 60_000,
  });
}

export function useUpdatePricingConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: PricingConfigPatch) => pricingConfigService.update(patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: pricingKeys.config }),
  });
}

/**
 * Server-authoritative fare quote for a measured route. Disabled until a real
 * distance is available (i.e. a destination has been chosen and routed).
 */
export function useFareQuote(distanceKm: number | null, durationMin: number | null) {
  const enabled = distanceKm !== null && durationMin !== null && distanceKm > 0;
  return useQuery({
    queryKey: pricingKeys.quote(distanceKm ?? 0, durationMin ?? 0),
    queryFn: () => pricingConfigService.quote(distanceKm as number, durationMin as number),
    enabled,
    staleTime: 30_000,
  });
}
