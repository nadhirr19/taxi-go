import { supabase } from '@/services/supabase';

export const roundTripService = {
  async set(
    rideId: string,
    enabled: boolean,
    waitMinutes: number,
    returnDistanceKm: number,
    returnDurationMin: number,
  ): Promise<number> {
    const { data, error } = await supabase.rpc('set_round_trip', {
      p_ride: rideId,
      p_enabled: enabled,
      p_wait_minutes: waitMinutes,
      p_return_distance_km: returnDistanceKm,
      p_return_duration_min: returnDurationMin,
    });
    if (error) throw error;
    return Number(data);
  },
};
