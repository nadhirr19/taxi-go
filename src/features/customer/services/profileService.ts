import { supabase } from '@/services/supabase';
import { mapCustomer, mapProfile } from '@/services/mappers';
import type { Customer, Profile } from '@/types/models';

/**
 * Reads and writes the authenticated user's own profile/customer records.
 * All access is constrained by RLS to `auth.uid()`, so no user id is passed —
 * the server derives it from the session.
 */
export const profileService = {
  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    return data ? mapProfile(data) : null;
  },

  async getCustomer(userId: string): Promise<Customer | null> {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    return data ? mapCustomer(data) : null;
  },

  async updateLanguage(userId: string, language: string): Promise<void> {
    const { error } = await supabase.from('profiles').update({ language }).eq('id', userId);
    if (error) throw error;
  },

  async updateCustomer(
    userId: string,
    patch: { firstName?: string | null; lastName?: string | null; avatarUrl?: string | null },
  ): Promise<Customer> {
    const row: {
      first_name?: string | null;
      last_name?: string | null;
      avatar_url?: string | null;
    } = {};
    if (patch.firstName !== undefined) row.first_name = patch.firstName;
    if (patch.lastName !== undefined) row.last_name = patch.lastName;
    if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl;

    const { data, error } = await supabase
      .from('customers')
      .update(row)
      .eq('id', userId)
      .select('*')
      .single();
    if (error) throw error;
    return mapCustomer(data);
  },
};
