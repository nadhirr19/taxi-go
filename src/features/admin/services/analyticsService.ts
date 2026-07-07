import { supabase } from '@/services/supabase';

export interface AnalyticsSummary {
  ridesTotal: number;
  ridesCompleted: number;
  ridesCancelled: number;
  cancellationRate: number;
  revenue: number;
  commission: number;
  avgFare: number;
  avgDurationMin: number;
  avgWaitMin: number;
  roundTripRides: number;
  stopRides: number;
  destChangeRides: number;
  warnings: number;
  suspensions: number;
  newCustomers: number;
  activeDrivers: number;
}
export interface DayPoint { day: string; rides: number; revenue: number }
export interface HourPoint { hour: number; rides: number }
export interface TopDriver { driverId: string; name: string | null; rides: number; earnings: number }
export interface TopCustomer { customerId: string; name: string | null; rides: number }

export interface AnalyticsBundle {
  summary: AnalyticsSummary;
  byDay: DayPoint[];
  peakHours: HourPoint[];
  topDrivers: TopDriver[];
  topCustomers: TopCustomer[];
}

export const analyticsService = {
  async load(fromIso: string, toIso: string): Promise<AnalyticsBundle> {
    const args = { p_from: fromIso, p_to: toIso };
    const [s, d, h, td, tc] = await Promise.all([
      supabase.rpc('admin_analytics', args),
      supabase.rpc('admin_rides_by_day', args),
      supabase.rpc('admin_peak_hours', args),
      supabase.rpc('admin_top_drivers', args),
      supabase.rpc('admin_top_customers', args),
    ]);
    if (s.error) throw s.error;
    if (d.error) throw d.error;
    if (h.error) throw h.error;
    if (td.error) throw td.error;
    if (tc.error) throw tc.error;
    const r = s.data?.[0];
    return {
      summary: {
        ridesTotal: Number(r?.rides_total ?? 0),
        ridesCompleted: Number(r?.rides_completed ?? 0),
        ridesCancelled: Number(r?.rides_cancelled ?? 0),
        cancellationRate: Number(r?.cancellation_rate ?? 0),
        revenue: Number(r?.revenue ?? 0),
        commission: Number(r?.commission ?? 0),
        avgFare: Number(r?.avg_fare ?? 0),
        avgDurationMin: Number(r?.avg_duration_min ?? 0),
        avgWaitMin: Number(r?.avg_wait_min ?? 0),
        roundTripRides: Number(r?.round_trip_rides ?? 0),
        stopRides: Number(r?.stop_rides ?? 0),
        destChangeRides: Number(r?.dest_change_rides ?? 0),
        warnings: Number(r?.warnings ?? 0),
        suspensions: Number(r?.suspensions ?? 0),
        newCustomers: Number(r?.new_customers ?? 0),
        activeDrivers: Number(r?.active_drivers ?? 0),
      },
      byDay: (d.data ?? []).map((x) => ({ day: x.day, rides: Number(x.rides), revenue: Number(x.revenue) })),
      peakHours: (h.data ?? []).map((x) => ({ hour: Number(x.hour), rides: Number(x.rides) })),
      topDrivers: (td.data ?? []).map((x) => ({
        driverId: x.driver_id, name: x.name, rides: Number(x.rides), earnings: Number(x.earnings),
      })),
      topCustomers: (tc.data ?? []).map((x) => ({
        customerId: x.customer_id, name: x.name, rides: Number(x.rides),
      })),
    };
  },
};
