import { supabase } from '@/services/supabase';
import { mapPublicDriver, mapRide } from '@/services/mappers';
import type { PublicDriver, Ride } from '@/types/models';

/**
 * Customer-facing ride operations. Every state change goes through a server
 * function (RPC) that verifies identity, ownership and status — the client
 * never writes ride rows or prices directly.
 */
export interface RideRequestInput {
  pickup: { lat: number; lng: number };
  dest: { lat: number; lng: number };
  distanceKm: number;
  durationMin: number;
  destLabel: string;
  passengerCount: number;
}

export const rideService = {
  async requestRide(input: RideRequestInput): Promise<string> {
    const { data, error } = await supabase.rpc('request_ride', {
      p_pickup_lat: input.pickup.lat,
      p_pickup_lng: input.pickup.lng,
      p_dest_lat: input.dest.lat,
      p_dest_lng: input.dest.lng,
      p_distance_km: input.distanceKm,
      p_duration_min: input.durationMin,
      p_dest_label: input.destLabel,
      p_passenger_count: input.passengerCount,
    });
    if (error) throw error;
    return data as string;
  },

  async getRide(id: string): Promise<Ride | null> {
    const { data, error } = await supabase.from('rides').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? mapRide(data) : null;
  },

  async listMyRides(): Promise<Ride[]> {
    const { data, error } = await supabase
      .from('rides')
      .select('*')
      .order('requested_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapRide);
  },

  async cancelRide(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('cancel_ride', { p_ride: id, p_reason: reason });
    if (error) throw error;
  },

  async rateRide(id: string, rating: number): Promise<void> {
    const { error } = await supabase.rpc('rate_ride', { p_ride: id, p_rating: rating });
    if (error) throw error;
  },

  async getRideDriver(id: string): Promise<PublicDriver | null> {
    const { data, error } = await supabase.rpc('ride_driver_public', { p_ride: id });
    if (error) throw error;
    const row = data?.[0];
    return row ? mapPublicDriver(row) : null;
  },

  /**
   * Advances dispatch for a searching ride: expires a stale offer and offers
   * the ride to the next nearest driver. Returns the new offer id, or null when
   * no driver is available. Driven from the customer's ride screen so timeouts
   * progress without a background scheduler.
   */
  async advanceDispatch(rideId: string): Promise<string | null> {
    const { data, error } = await supabase.rpc('advance_dispatch', {
      p_ride: rideId,
      p_timeout_seconds: 20,
    });
    if (error) throw error;
    return (data as string | null) ?? null;
  },
};
