import { supabase } from '@/services/supabase';

export interface DriverTodaySummary {
  gross: number;
  commission: number;
  net: number;
  rides: number;
}

export const summaryService = {
  async today(): Promise<DriverTodaySummary> {
    const { data, error } = await supabase.rpc('driver_today_summary');
    if (error) throw error;
    const r = data?.[0];
    return {
      gross: Number(r?.gross ?? 0),
      commission: Number(r?.commission ?? 0),
      net: Number(r?.net ?? 0),
      rides: Number(r?.rides ?? 0),
    };
  },
};
