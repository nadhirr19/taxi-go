import { supabase } from '@/services/supabase';
import { mapFavorite } from '@/services/mappers';
import type { FavoritePlace, FavoritePlaceInput } from '@/types/models';

/**
 * CRUD for a customer's favorite places. RLS ensures a caller can only touch
 * rows where `customer_id = auth.uid()`, so `customerId` is passed explicitly
 * only to satisfy the not-null insert column.
 */
export const favoritesService = {
  async list(customerId: string): Promise<FavoritePlace[]> {
    const { data, error } = await supabase
      .from('favorite_places')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(mapFavorite);
  },

  async create(customerId: string, input: FavoritePlaceInput): Promise<FavoritePlace> {
    const { data, error } = await supabase
      .from('favorite_places')
      .insert({
        customer_id: customerId,
        kind: input.kind,
        label: input.label,
        address: input.address ?? null,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapFavorite(data);
  },

  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('favorite_places').delete().eq('id', id);
    if (error) throw error;
  },
};
