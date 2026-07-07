import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { commissionService, type CommissionConfig } from '@/features/admin/services/commissionService';

export function useCommissionConfig() {
  return useQuery({ queryKey: ['commission', 'config'], queryFn: () => commissionService.getConfig() });
}

export function useUpdateCommissionConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: CommissionConfig) => commissionService.updateConfig(patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['commission'] }),
  });
}

export function useCommissionStats() {
  return useQuery({
    queryKey: ['commission', 'stats'],
    queryFn: () => commissionService.stats(),
    refetchInterval: 30_000,
  });
}
