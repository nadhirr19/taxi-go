import { supabase } from '@/services/supabase';

export interface PendingDestinationChange {
  id: string;
  rideId: string;
  newDestLabel: string | null;
  newFare: number | null;
  newDistanceKm: number | null;
  status: 'pending' | 'accepted' | 'rejected';
}

interface ChangeRow {
  id: string;
  ride_id: string;
  new_dest_label: string | null;
  new_fare: number | null;
  new_distance_km: number | null;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface RequestDestinationChangeInput {
  rideId: string;
  destLat: number;
  destLng: number;
  destLabel: string;
  distanceKm: number;
  durationMin: number;
}

export const destinationChangeService = {
  async request(input: RequestDestinationChangeInput): Promise<string> {
    const { data, error } = await supabase.rpc('request_destination_change', {
      p_ride: input.rideId,
      p_dest_lat: input.destLat,
      p_dest_lng: input.destLng,
      p_dest_label: input.destLabel,
      p_distance_km: input.distanceKm,
      p_duration_min: input.durationMin,
    });
    if (error) throw error;
    return data as string;
  },

  async respond(changeId: string, accept: boolean): Promise<void> {
    const { error } = await supabase.rpc('respond_destination_change', {
      p_change: changeId,
      p_accept: accept,
    });
    if (error) throw error;
  },

  async pendingForRide(rideId: string): Promise<PendingDestinationChange | null> {
    const { data, error } = await supabase
      .from('ride_destination_changes')
      .select('id, ride_id, new_dest_label, new_fare, new_distance_km, status')
      .eq('ride_id', rideId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const row = data as ChangeRow;
    return {
      id: row.id,
      rideId: row.ride_id,
      newDestLabel: row.new_dest_label,
      newFare: row.new_fare === null ? null : Number(row.new_fare),
      newDistanceKm: row.new_distance_km === null ? null : Number(row.new_distance_km),
      status: row.status,
    };
  },
};
