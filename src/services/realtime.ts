import { supabase } from '@/services/supabase';

/**
 * Thin wrappers over Supabase Realtime. Each returns an unsubscribe function.
 * Callers get a lightweight signal ("something changed") and refetch through
 * React Query, which keeps a single source of truth for the data.
 */

type Unsubscribe = () => void;

export function subscribeToRide(rideId: string, onChange: () => void): Unsubscribe {
  const channel = supabase
    .channel(`ride:${rideId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'rides', filter: `id=eq.${rideId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToSearchingRides(onChange: () => void): Unsubscribe {
  const channel = supabase
    .channel('rides:searching')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'rides', filter: 'status=eq.searching' },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToDriverRides(driverId: string, onChange: () => void): Unsubscribe {
  const channel = supabase
    .channel(`driver-rides:${driverId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'rides', filter: `driver_id=eq.${driverId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToNotifications(userId: string, onChange: () => void): Unsubscribe {
  const channel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToDriverOffers(driverId: string, onChange: () => void): Unsubscribe {
  const channel = supabase
    .channel(`driver-offers:${driverId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ride_offers', filter: `driver_id=eq.${driverId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export function subscribeToChat(rideId: string, onChange: () => void): Unsubscribe {
  const channel = supabase
    .channel(`chat:${rideId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'chat_messages', filter: `ride_id=eq.${rideId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/** Realtime destination-change events for a ride (reuses the same channel style). */
export function subscribeToDestinationChanges(rideId: string, onChange: () => void): Unsubscribe {
  const channel = supabase
    .channel(`ride-dest:${rideId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ride_destination_changes', filter: `ride_id=eq.${rideId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/** Realtime stop-list changes for a ride. */
export function subscribeToStops(rideId: string, onChange: () => void): Unsubscribe {
  const channel = supabase
    .channel(`ride-stops:${rideId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ride_stops', filter: `ride_id=eq.${rideId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export interface LivePosition {
  lat: number;
  lng: number;
  heading: number | null;
}

/**
 * Ephemeral live-location channel (Supabase Realtime broadcast — not DB-backed,
 * so it's instant and not RLS-gated). The taxi sends ~every 2s; the customer
 * subscribes. Used purely for smooth on-map movement; the durable location is
 * still written to `drivers` for recovery.
 */
export function createLocationBroadcaster(rideId: string): {
  send: (pos: LivePosition) => void;
  close: () => void;
} {
  const channel = supabase.channel(`ride-loc:${rideId}`, { config: { broadcast: { ack: false } } });
  channel.subscribe();
  return {
    send: (pos) => {
      void channel.send({ type: 'broadcast', event: 'loc', payload: pos });
    },
    close: () => {
      void supabase.removeChannel(channel);
    },
  };
}

export function subscribeToDriverLocation(
  rideId: string,
  onPosition: (pos: LivePosition) => void,
): Unsubscribe {
  const channel = supabase
    .channel(`ride-loc:${rideId}`)
    .on('broadcast', { event: 'loc' }, (msg) => {
      const p = msg.payload as LivePosition;
      if (typeof p?.lat === 'number' && typeof p?.lng === 'number') onPosition(p);
    })
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
