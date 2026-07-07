import { supabase } from '@/services/supabase';

export interface AdminCustomer {
  id: string;
  firstName: string | null;
  lastName: string | null;
  rideCount: number;
  createdAt: string;
}

export const customerAdminService = {
  async list(): Promise<AdminCustomer[]> {
    const { data, error } = await supabase
      .from('customers')
      .select('id, first_name, last_name, ride_count, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      rideCount: row.ride_count,
      createdAt: row.created_at,
    }));
  },
};
