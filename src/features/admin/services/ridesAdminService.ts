import { supabase } from '@/services/supabase';
import type { RideStatus } from '@/types/models';

export interface AdminRide {
  id: string;
  status: RideStatus;
  fare: number;
  distanceKm: number | null;
  passengerCount: number;
  destLabel: string | null;
  createdAt: string;
}

export const ridesAdminService = {
  async list(): Promise<AdminRide[]> {
    const { data, error } = await supabase.rpc('admin_recent_rides', { p_limit: 100 });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id,
      status: r.status,
      fare: Number(r.fare),
      distanceKm: r.distance_km === null ? null : Number(r.distance_km),
      passengerCount: r.passenger_count,
      destLabel: r.dest_label,
      createdAt: r.created_at,
    }));
  },
};
