import { supabase } from '@/services/supabase';

export type CommissionType = 'fixed' | 'percent';

export interface CommissionConfig {
  type: CommissionType;
  value: number;
}

export interface CommissionStats {
  today: number;
  week: number;
  month: number;
  allTime: number;
  completedRides: number;
  avgCommission: number;
}

export const commissionService = {
  async getConfig(): Promise<CommissionConfig> {
    const { data, error } = await supabase
      .from('commission_config')
      .select('type, value')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw error;
    return {
      type: (data?.type as CommissionType) ?? 'fixed',
      value: Number(data?.value ?? 1),
    };
  },

  async updateConfig(patch: CommissionConfig): Promise<void> {
    const { error } = await supabase
      .from('commission_config')
      .update({ type: patch.type, value: patch.value })
      .eq('id', 1);
    if (error) throw error;
  },

  async stats(): Promise<CommissionStats> {
    const { data, error } = await supabase.rpc('admin_commission_stats');
    if (error) throw error;
    const r = data?.[0];
    return {
      today: Number(r?.today ?? 0),
      week: Number(r?.week ?? 0),
      month: Number(r?.month ?? 0),
      allTime: Number(r?.all_time ?? 0),
      completedRides: Number(r?.completed_rides ?? 0),
      avgCommission: Number(r?.avg_commission ?? 0),
    };
  },
};
