import { supabase } from '@/services/supabase';

export const waitingService = {
  async start(rideId: string): Promise<void> {
    const { error } = await supabase.rpc('start_waiting', { p_ride: rideId });
    if (error) throw error;
  },
  async stop(rideId: string): Promise<number> {
    const { data, error } = await supabase.rpc('stop_waiting', { p_ride: rideId });
    if (error) throw error;
    return Number(data);
  },
};
