import { supabase } from '@/services/supabase';

export interface ScheduledRide {
  id: string;
  pickupLabel: string | null;
  destLabel: string | null;
  passengerCount: number;
  isRoundTrip: boolean;
  scheduledAt: string;
  status: 'scheduled' | 'dispatched' | 'cancelled';
}

interface Row {
  id: string;
  pickup_label: string | null;
  dest_label: string | null;
  passenger_count: number;
  is_round_trip: boolean;
  scheduled_at: string;
  status: 'scheduled' | 'dispatched' | 'cancelled';
}

export interface CreateScheduledInput {
  pickupLat: number;
  pickupLng: number;
  pickupLabel: string;
  destLat: number;
  destLng: number;
  destLabel: string;
  distanceKm: number;
  durationMin: number;
  passengerCount: number;
  isRoundTrip: boolean;
  scheduledAt: string;
}

export const scheduledService = {
  async list(): Promise<ScheduledRide[]> {
    const { data, error } = await supabase
      .from('scheduled_rides')
      .select('id, pickup_label, dest_label, passenger_count, is_round_trip, scheduled_at, status')
      .order('scheduled_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((r: Row) => ({
      id: r.id,
      pickupLabel: r.pickup_label,
      destLabel: r.dest_label,
      passengerCount: r.passenger_count,
      isRoundTrip: r.is_round_trip,
      scheduledAt: r.scheduled_at,
      status: r.status,
    }));
  },

  async create(input: CreateScheduledInput): Promise<string> {
    const { data, error } = await supabase.rpc('create_scheduled_ride', {
      p_pickup_lat: input.pickupLat,
      p_pickup_lng: input.pickupLng,
      p_pickup_label: input.pickupLabel,
      p_dest_lat: input.destLat,
      p_dest_lng: input.destLng,
      p_dest_label: input.destLabel,
      p_distance_km: input.distanceKm,
      p_duration_min: input.durationMin,
      p_passenger_count: input.passengerCount,
      p_is_round_trip: input.isRoundTrip,
      p_scheduled_at: input.scheduledAt,
    });
    if (error) throw error;
    return data as string;
  },

  async cancel(id: string): Promise<void> {
    const { error } = await supabase.rpc('cancel_scheduled_ride', { p_id: id });
    if (error) throw error;
  },
};
