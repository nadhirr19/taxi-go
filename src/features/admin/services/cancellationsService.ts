import { supabase } from '@/services/supabase';

export type CancelFilter = 'all' | 'customer' | 'driver';

export interface AdminCancellation {
  id: string;
  rideId: string;
  actorId: string | null;
  cancelledBy: 'customer' | 'driver' | 'system';
  reason: string | null;
  afterAcceptance: boolean;
  createdAt: string;
  customerName: string | null;
  customerPhone: string | null;
  taxiName: string | null;
  actorWarnings: number;
  actorPenalty: string;
}

export const cancellationsService = {
  async list(search: string, filter: CancelFilter): Promise<AdminCancellation[]> {
    const { data, error } = await supabase.rpc('admin_cancellations', {
      p_search: search || null,
      p_by: filter === 'all' ? null : filter,
    });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id,
      rideId: r.ride_id,
      actorId: r.actor_id,
      cancelledBy: r.cancelled_by,
      reason: r.reason,
      afterAcceptance: r.after_acceptance,
      createdAt: r.created_at,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      taxiName: r.taxi_name,
      actorWarnings: r.actor_warnings,
      actorPenalty: r.actor_penalty,
    }));
  },

  async resetWarnings(userId: string): Promise<void> {
    const { error } = await supabase.rpc('admin_reset_warnings', { p_user: userId });
    if (error) throw error;
  },
};
