import { supabase } from '@/services/supabase';
import { mapDriverSelf, mapRide } from '@/services/mappers';
import type { DriverSelf, Ride } from '@/types/models';

/** Driver-facing operations. Presence/location/lifecycle all via RPC. */
export const driverService = {
  async getMyDriver(userId: string): Promise<DriverSelf | null> {
    const { data, error } = await supabase
      .from('drivers')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    return data ? mapDriverSelf(data) : null;
  },

  async setOnline(online: boolean): Promise<void> {
    const { error } = await supabase.rpc('set_driver_online', { p_online: online });
    if (error) throw error;
  },

  async startShift(): Promise<void> {
    const { error } = await supabase.rpc('start_shift');
    if (error) throw error;
  },

  async endShift(): Promise<void> {
    const { error } = await supabase.rpc('end_shift');
    if (error) throw error;
  },

  async setBreak(on: boolean): Promise<void> {
    const { error } = await supabase.rpc('set_break', { p_on: on });
    if (error) throw error;
  },

  async setLocation(lat: number, lng: number): Promise<void> {
    const { error } = await supabase.rpc('set_driver_location', { p_lat: lat, p_lng: lng });
    if (error) throw error;
  },

  async listSearching(): Promise<Ride[]> {
    const { data, error } = await supabase
      .from('rides')
      .select('*')
      .eq('status', 'searching')
      .is('driver_id', null)
      .order('requested_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapRide);
  },

  async myActiveRide(userId: string): Promise<Ride | null> {
    const { data, error } = await supabase
      .from('rides')
      .select('*')
      .eq('driver_id', userId)
      .in('status', ['accepted', 'arrived', 'in_progress'])
      .maybeSingle();
    if (error) throw error;
    return data ? mapRide(data) : null;
  },

  async listMyTrips(userId: string): Promise<Ride[]> {
    const { data, error } = await supabase
      .from('rides')
      .select('*')
      .eq('driver_id', userId)
      .order('requested_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(mapRide);
  },

  async accept(id: string): Promise<void> {
    const { error } = await supabase.rpc('accept_ride', { p_ride: id });
    if (error) throw error;
  },
  async arrived(id: string): Promise<void> {
    const { error } = await supabase.rpc('driver_arrived', { p_ride: id });
    if (error) throw error;
  },
  async start(id: string): Promise<void> {
    const { error } = await supabase.rpc('start_ride', { p_ride: id });
    if (error) throw error;
  },
  async complete(id: string): Promise<void> {
    const { error } = await supabase.rpc('complete_ride', { p_ride: id });
    if (error) throw error;
  },
  async cancel(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('cancel_ride', { p_ride: id, p_reason: reason });
    if (error) throw error;
  },
};
