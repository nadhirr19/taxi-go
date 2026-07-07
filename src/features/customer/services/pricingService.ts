import { supabase } from '@/services/supabase';
import type { Area, Fare, Route, RouteWithAreas } from '@/types/models';

interface AreaRow {
  id: string;
  name: string;
  active: boolean;
}

function mapArea(row: AreaRow): Area {
  return { id: row.id, name: row.name, active: row.active };
}

interface RouteRow {
  id: string;
  from_area_id: string;
  to_area_id: string;
  day_price: number;
  night_price: number;
  active: boolean;
}

function mapRoute(row: RouteRow): Route {
  return {
    id: row.id,
    fromAreaId: row.from_area_id,
    toAreaId: row.to_area_id,
    dayPrice: Number(row.day_price),
    nightPrice: Number(row.night_price),
    active: row.active,
  };
}

export interface RouteInput {
  fromAreaId: string;
  toAreaId: string;
  dayPrice: number;
  nightPrice: number;
}

/**
 * Reads pricing data and (for admins) manages it. Fares are never computed on
 * the client — `getFare` calls a server function that applies the current
 * server time and returns the authoritative price.
 */
export const pricingService = {
  async listAreas(): Promise<Area[]> {
    const { data, error } = await supabase
      .from('areas')
      .select('id, name, active')
      .eq('active', true)
      .order('name');
    if (error) throw error;
    return (data ?? []).map(mapArea);
  },

  async listRoutes(): Promise<RouteWithAreas[]> {
    // Join area names for display. Supabase resolves the FK relationships.
    const { data, error } = await supabase
      .from('routes')
      .select(
        'id, from_area_id, to_area_id, day_price, night_price, active,' +
          'from_area:areas!routes_from_area_id_fkey(name),' +
          'to_area:areas!routes_to_area_id_fkey(name)',
      )
      .order('created_at');
    if (error) throw error;

    type Joined = RouteRow & {
      from_area: { name: string } | null;
      to_area: { name: string } | null;
    };

    return ((data ?? []) as unknown as Joined[]).map((row) => ({
      ...mapRoute(row),
      fromAreaName: row.from_area?.name ?? '—',
      toAreaName: row.to_area?.name ?? '—',
    }));
  },

  async getFare(fromAreaId: string, toAreaId: string): Promise<Fare | null> {
    const { data, error } = await supabase.rpc('current_fare', {
      p_from: fromAreaId,
      p_to: toAreaId,
    });
    if (error) throw error;
    const row = data?.[0];
    return row ? { routeId: row.route_id, price: Number(row.price), night: row.night } : null;
  },

  // --- Admin operations (RLS restricts these to admins) ---

  async createRoute(input: RouteInput): Promise<void> {
    const { error } = await supabase.from('routes').insert({
      from_area_id: input.fromAreaId,
      to_area_id: input.toAreaId,
      day_price: input.dayPrice,
      night_price: input.nightPrice,
    });
    if (error) throw error;
  },

  async updateRoutePrices(id: string, dayPrice: number, nightPrice: number): Promise<void> {
    const { error } = await supabase
      .from('routes')
      .update({ day_price: dayPrice, night_price: nightPrice })
      .eq('id', id);
    if (error) throw error;
  },

  async deleteRoute(id: string): Promise<void> {
    const { error } = await supabase.from('routes').delete().eq('id', id);
    if (error) throw error;
  },

  async createArea(name: string): Promise<void> {
    const { error } = await supabase.from('areas').insert({ name });
    if (error) throw error;
  },
};
