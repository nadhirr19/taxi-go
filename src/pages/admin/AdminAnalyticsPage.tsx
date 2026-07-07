import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n, type TranslationKey } from '@/i18n/I18nContext';
import { useAnalytics } from '@/features/admin/hooks/useAnalytics';
import { formatDinar } from '@/utils/money';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function AdminAnalyticsPage() {
  const { t, locale } = useI18n();
  const [from, setFrom] = useState(isoDaysAgo(30));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [applied, setApplied] = useState({ from: isoDaysAgo(30), to: new Date().toISOString().slice(0, 10) });

  const fromIso = useMemo(() => new Date(applied.from + 'T00:00:00').toISOString(), [applied.from]);
  const toIso = useMemo(() => new Date(applied.to + 'T23:59:59').toISOString(), [applied.to]);
  const analytics = useAnalytics(fromIso, toIso);
  const data = analytics.data;

  const maxDay = Math.max(1, ...(data?.byDay.map((d) => d.rides) ?? [0]));
  const maxHour = Math.max(1, ...(data?.peakHours.map((h) => h.rides) ?? [0]));

  function exportCsv() {
    if (!data) return;
    const s = data.summary;
    const rows: string[] = [];
    rows.push('metric,value');
    (Object.entries({
      rides_total: s.ridesTotal, rides_completed: s.ridesCompleted, rides_cancelled: s.ridesCancelled,
      cancellation_rate: s.cancellationRate, revenue: s.revenue, commission: s.commission,
      avg_fare: s.avgFare, avg_duration_min: s.avgDurationMin, avg_wait_min: s.avgWaitMin,
      round_trip_rides: s.roundTripRides, stop_rides: s.stopRides, dest_change_rides: s.destChangeRides,
      warnings: s.warnings, suspensions: s.suspensions, new_customers: s.newCustomers, active_drivers: s.activeDrivers,
    }) as [string, number][]).forEach(([k, v]) => rows.push(`${k},${v}`));
    rows.push('');
    rows.push('day,rides,revenue');
    data.byDay.forEach((d) => rows.push(`${d.day},${d.rides},${d.revenue}`));
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics_${applied.from}_${applied.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const stat = (labelKey: TranslationKey, value: string | number) => (
    <Card>
      <p className="text-xs text-muted">{t(labelKey)}</p>
      <p className="mt-1 text-xl font-bold text-ink">{value}</p>
    </Card>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <h1 className="font-display text-2xl font-bold">{t('analytics.title')}</h1>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-xs text-muted">
            {t('analytics.from')}
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
              className="h-9 rounded-lg border border-border bg-surface px-2 text-ink" />
          </label>
          <label className="flex flex-col text-xs text-muted">
            {t('analytics.to')}
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
              className="h-9 rounded-lg border border-border bg-surface px-2 text-ink" />
          </label>
          <Button variant="secondary" onClick={() => setApplied({ from, to })}>{t('analytics.apply')}</Button>
          <Button variant="secondary" onClick={exportCsv} disabled={!data}>{t('analytics.exportCsv')}</Button>
          <Button variant="secondary" onClick={() => window.print()} disabled={!data}>{t('analytics.exportPdf')}</Button>
        </div>
      </div>

      {analytics.isLoading || !data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stat('analytics.ridesTotal', data.summary.ridesTotal)}
            {stat('analytics.completed', data.summary.ridesCompleted)}
            {stat('analytics.cancelled', data.summary.ridesCancelled)}
            {stat('analytics.cancelRate', `${data.summary.cancellationRate}%`)}
            {stat('analytics.revenue', formatDinar(data.summary.revenue))}
            {stat('analytics.commission', formatDinar(data.summary.commission))}
            {stat('analytics.avgFare', formatDinar(data.summary.avgFare))}
            {stat('analytics.avgDuration', `${data.summary.avgDurationMin} ${t('analytics.min')}`)}
            {stat('analytics.avgWait', `${data.summary.avgWaitMin} ${t('analytics.min')}`)}
            {stat('analytics.roundTrips', data.summary.roundTripRides)}
            {stat('analytics.stopRides', data.summary.stopRides)}
            {stat('analytics.destChanges', data.summary.destChangeRides)}
            {stat('analytics.warnings', data.summary.warnings)}
            {stat('analytics.suspensions', data.summary.suspensions)}
            {stat('analytics.newCustomers', data.summary.newCustomers)}
            {stat('analytics.activeDrivers', data.summary.activeDrivers)}
          </div>

          <Card>
            <h2 className="mb-3 font-display text-lg font-bold">{t('analytics.ridesByDay')}</h2>
            {data.byDay.length === 0 ? (
              <p className="text-sm text-muted">{t('analytics.none')}</p>
            ) : (
              <div className="flex items-end gap-1 overflow-x-auto" style={{ height: 140 }}>
                {data.byDay.map((d) => (
                  <div key={d.day} className="flex min-w-6 flex-1 flex-col items-center justify-end gap-1">
                    <div className="w-full rounded-t bg-brand" style={{ height: `${(d.rides / maxDay) * 110}px` }} title={`${d.rides}`} />
                    <span className="text-[9px] text-muted">{d.day.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-display text-lg font-bold">{t('analytics.peakHours')}</h2>
            {data.peakHours.length === 0 ? (
              <p className="text-sm text-muted">{t('analytics.none')}</p>
            ) : (
              <div className="flex items-end gap-1" style={{ height: 120 }}>
                {data.peakHours.map((h) => (
                  <div key={h.hour} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <div className="w-full rounded-t bg-ink" style={{ height: `${(h.rides / maxHour) * 90}px` }} title={`${h.rides}`} />
                    <span className="text-[9px] text-muted">{h.hour}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <h2 className="mb-3 font-display text-lg font-bold">{t('analytics.topDrivers')}</h2>
              {data.topDrivers.length === 0 ? (
                <p className="text-sm text-muted">{t('analytics.none')}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {data.topDrivers.map((d) => (
                    <li key={d.driverId} className="flex justify-between text-sm">
                      <span className="truncate text-ink">{d.name ?? d.driverId.slice(0, 8)}</span>
                      <span className="text-muted">{d.rides} · {formatDinar(d.earnings)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <h2 className="mb-3 font-display text-lg font-bold">{t('analytics.topCustomers')}</h2>
              {data.topCustomers.length === 0 ? (
                <p className="text-sm text-muted">{t('analytics.none')}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {data.topCustomers.map((c) => (
                    <li key={c.customerId} className="flex justify-between text-sm">
                      <span className="truncate text-ink">{c.name?.trim() || c.customerId.slice(0, 8)}</span>
                      <span className="text-muted">{c.rides}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          <p className="text-xs text-muted">
            {new Date(fromIso).toLocaleDateString(locale)} — {new Date(toIso).toLocaleDateString(locale)}
          </p>
        </>
      )}
    </div>
  );
}
