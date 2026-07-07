import { supabase } from '@/services/supabase';

export interface RideOffer {
  id: string;
  rideId: string;
  distanceKm: number | null;
  fare: number;
  isNight: boolean;
  pickupLat: number | null;
  pickupLng: number | null;
  destLabel: string | null;
  passengerCount: number;
}

interface OfferRow {
  id: string;
  ride_id: string;
  distance_km: number | null;
  rides: {
    fare: number;
    is_night: boolean;
    pickup_lat: number | null;
    pickup_lng: number | null;
    dest_label: string | null;
    passenger_count: number;
  } | null;
}

export const offerService = {
  async listPending(driverId: string): Promise<RideOffer[]> {
    const { data, error } = await supabase
      .from('ride_offers')
      .select(
        'id, ride_id, distance_km, rides(fare, is_night, pickup_lat, pickup_lng, dest_label, passenger_count)',
      )
      .eq('driver_id', driverId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });
    if (error) throw error;

    return ((data ?? []) as unknown as OfferRow[])
      .filter((o) => o.rides)
      .map((o) => ({
        id: o.id,
        rideId: o.ride_id,
        distanceKm: o.distance_km === null ? null : Number(o.distance_km),
        fare: Number(o.rides!.fare),
        isNight: o.rides!.is_night,
        pickupLat: o.rides!.pickup_lat,
        pickupLng: o.rides!.pickup_lng,
        destLabel: o.rides!.dest_label,
        passengerCount: o.rides!.passenger_count ?? 1,
      }));
  },

  async respond(offerId: string, accept: boolean): Promise<void> {
    const { error } = await supabase.rpc('respond_ride_offer', {
      p_offer: offerId,
      p_accept: accept,
    });
    if (error) throw error;
  },
};
