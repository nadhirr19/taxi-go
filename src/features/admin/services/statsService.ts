import { supabase } from '@/services/supabase';

export interface DashboardStats {
  totalCustomers: number;
  totalDrivers: number;
  pendingDrivers: number;
  onlineDrivers: number;
  activeRides: number;
  completedRides: number;
  cancelledRides: number;
  revenueTotal: number;
  revenueToday: number;
  driverEarningsTotal: number;
  avgFare: number;
}

export const statsService = {
  async get(): Promise<DashboardStats> {
    const { data, error } = await supabase.rpc('admin_dashboard_stats');
    if (error) throw error;
    const r = data?.[0];
    return {
      totalCustomers: Number(r?.total_customers ?? 0),
      totalDrivers: Number(r?.total_drivers ?? 0),
      pendingDrivers: Number(r?.pending_drivers ?? 0),
      onlineDrivers: Number(r?.online_drivers ?? 0),
      activeRides: Number(r?.active_rides ?? 0),
      completedRides: Number(r?.completed_rides ?? 0),
      cancelledRides: Number(r?.cancelled_rides ?? 0),
      revenueTotal: Number(r?.revenue_total ?? 0),
      revenueToday: Number(r?.revenue_today ?? 0),
      driverEarningsTotal: Number(r?.driver_earnings_total ?? 0),
      avgFare: Number(r?.avg_fare ?? 0),
    };
  },
};
