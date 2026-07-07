import { supabase } from '@/services/supabase';
import type { DriverStatus } from '@/types/models';

export interface DriverShiftRow {
  driverId: string;
  publicId: string | null;
  fullName: string | null;
  status: DriverStatus;
  shiftStart: string;
  durationHours: number;
  currentLat: number | null;
  currentLng: number | null;
  ridesToday: number;
  earningsToday: number;
}

export const shiftsService = {
  async list(): Promise<DriverShiftRow[]> {
    const { data, error } = await supabase.rpc('admin_driver_shifts');
    if (error) throw error;
    return (data ?? []).map((r) => ({
      driverId: r.driver_id,
      publicId: r.public_id,
      fullName: r.full_name,
      status: r.status,
      shiftStart: r.shift_start,
      durationHours: Number(r.duration_hours),
      currentLat: r.current_lat,
      currentLng: r.current_lng,
      ridesToday: Number(r.rides_today),
      earningsToday: Number(r.earnings_today),
    }));
  },
};
