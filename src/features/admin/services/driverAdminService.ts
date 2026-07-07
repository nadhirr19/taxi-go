import { supabase } from '@/services/supabase';
import { mapAdminDriver } from '@/services/mappers';
import type { AdminDriver } from '@/types/models';

export interface OnboardDriverInput {
  phone: string;
  fullName: string;
  vehicleType: string;
}

/**
 * Admin driver operations. Approval/status changes are plain table updates the
 * admin RLS policy permits. Creating a driver requires elevating a user's role,
 * which only the service role may do — so onboarding goes through a secure Edge
 * Function (see supabase/functions/admin-onboard-driver).
 */
export const driverAdminService = {
  async list(): Promise<AdminDriver[]> {
    const { data, error } = await supabase
      .from('drivers')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapAdminDriver);
  },

  async approve(id: string): Promise<void> {
    const { error } = await supabase.rpc('admin_approve_driver', { p_driver: id });
    if (error) throw error;
  },

  async reject(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('admin_reject_driver', { p_driver: id, p_reason: reason });
    if (error) throw error;
  },

  async suspend(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('admin_suspend_driver', { p_driver: id, p_reason: reason });
    if (error) throw error;
  },

  async reactivate(id: string): Promise<void> {
    const { error } = await supabase.rpc('admin_reactivate_driver', { p_driver: id });
    if (error) throw error;
  },

  async onboard(input: OnboardDriverInput): Promise<void> {
    const { error } = await supabase.functions.invoke('admin-onboard-driver', { body: input });
    if (error) throw error;
  },
};
