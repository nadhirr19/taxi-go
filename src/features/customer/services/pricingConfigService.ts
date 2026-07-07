import { supabase } from '@/services/supabase';
import type { FareQuote, PricingConfig } from '@/types/models';

interface ConfigRow {
  base_fare: number;
  per_km: number;
  per_minute: number;
  min_fare: number;
  night_multiplier: number;
}

function mapConfig(row: ConfigRow): PricingConfig {
  return {
    baseFare: Number(row.base_fare),
    perKm: Number(row.per_km),
    perMinute: Number(row.per_minute),
    minFare: Number(row.min_fare),
    nightMultiplier: Number(row.night_multiplier),
  };
}

export interface PricingConfigPatch {
  baseFare: number;
  perKm: number;
  perMinute: number;
  minFare: number;
  nightMultiplier: number;
}

export const pricingConfigService = {
  async get(): Promise<PricingConfig> {
    const { data, error } = await supabase
      .from('pricing_config')
      .select('base_fare, per_km, per_minute, min_fare, night_multiplier')
      .eq('id', 1)
      .single();
    if (error) throw error;
    return mapConfig(data);
  },

  /** Server-authoritative quote for a route's distance (km) and duration (min). */
  async quote(distanceKm: number, durationMin: number): Promise<FareQuote> {
    const { data, error } = await supabase.rpc('quote_fare', {
      p_distance_km: distanceKm,
      p_duration_min: durationMin,
    });
    if (error) throw error;
    const row = data?.[0];
    return row ? { price: Number(row.price), night: row.night } : { price: 0, night: false };
  },

  async update(patch: PricingConfigPatch): Promise<void> {
    const { error } = await supabase
      .from('pricing_config')
      .update({
        base_fare: patch.baseFare,
        per_km: patch.perKm,
        per_minute: patch.perMinute,
        min_fare: patch.minFare,
        night_multiplier: patch.nightMultiplier,
      })
      .eq('id', 1);
    if (error) throw error;
  },
};
