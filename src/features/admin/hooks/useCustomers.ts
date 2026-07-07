import { useQuery } from '@tanstack/react-query';
import { customerAdminService } from '@/features/admin/services/customerAdminService';

export function useAdminCustomers() {
  return useQuery({
    queryKey: ['admin', 'customers'],
    queryFn: () => customerAdminService.list(),
  });
}
