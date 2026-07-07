import { supabase } from '@/services/supabase';

export interface RideStop {
  id: string;
  seq: number;
  lat: number;
  lng: number;
  label: string | null;
  waitingMinutes: number;
}

export interface StopInput {
  lat: number;
  lng: number;
  label: string;
  waiting: number;
}

interface StopRow {
  id: string;
  seq: number;
  lat: number;
  lng: number;
  label: string | null;
  waiting_minutes: number;
}

export const stopsService = {
  async list(rideId: string): Promise<RideStop[]> {
    const { data, error } = await supabase
      .from('ride_stops')
      .select('id, seq, lat, lng, label, waiting_minutes')
      .eq('ride_id', rideId)
      .order('seq', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((row: StopRow) => ({
      id: row.id,
      seq: row.seq,
      lat: row.lat,
      lng: row.lng,
      label: row.label,
      waitingMinutes: row.waiting_minutes,
    }));
  },

  async save(
    rideId: string,
    stops: StopInput[],
    totalDistanceKm: number,
    totalDurationMin: number,
  ): Promise<number> {
    const { data, error } = await supabase.rpc('set_ride_stops', {
      p_ride: rideId,
      p_stops: stops,
      p_total_distance_km: totalDistanceKm,
      p_total_duration_min: totalDurationMin,
    });
    if (error) throw error;
    return Number(data);
  },
};
