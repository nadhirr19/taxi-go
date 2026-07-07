import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n } from '@/i18n/I18nContext';
import { ROUTES } from '@/config/routes';
import { useAdminStats } from '@/features/admin/hooks/useStats';
import { useAdminShifts } from '@/features/admin/hooks/useShifts';
import { useCommissionStats } from '@/features/admin/hooks/useCommission';
import { useBroadcast } from '@/features/notifications/useNotifications';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { formatDinar } from '@/utils/money';

/** Admin dashboard: live platform metrics from the database. */
export default function AdminDashboardPage() {
  const { t } = useI18n();
  const stats = useAdminStats();
  const shifts = useAdminShifts();
  const commission = useCommissionStats();
  const broadcast = useBroadcast();
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annSent, setAnnSent] = useState(false);

  const cards: { label: string; value: string; accent?: boolean }[] = stats.data
    ? [
        { label: t('adminStats.revenueToday'), value: formatDinar(stats.data.revenueToday), accent: true },
        { label: t('adminStats.revenue'), value: formatDinar(stats.data.revenueTotal) },
        { label: t('adminStats.customers'), value: String(stats.data.totalCustomers) },
        { label: t('adminStats.drivers'), value: String(stats.data.totalDrivers) },
        { label: t('adminStats.pending'), value: String(stats.data.pendingDrivers) },
        { label: t('adminStats.online'), value: String(stats.data.onlineDrivers) },
        { label: t('adminStats.activeRides'), value: String(stats.data.activeRides) },
        { label: t('adminStats.completed'), value: String(stats.data.completedRides) },
        { label: t('adminStats.cancelled'), value: String(stats.data.cancelledRides) },
        { label: t('adminStats.earnings'), value: formatDinar(stats.data.driverEarningsTotal) },
        { label: t('adminStats.avgFare'), value: formatDinar(stats.data.avgFare) },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">{t('admin.dashboard')}</h1>

      {stats.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {cards.map((c) => (
            <Card key={c.label} className={c.accent ? 'bg-ink text-white' : undefined}>
              <p className={'text-xs ' + (c.accent ? 'text-white/70' : 'text-muted')}>{c.label}</p>
              <p className={'mt-1 text-2xl font-bold ' + (c.accent ? 'text-brand' : '')}>{c.value}</p>
            </Card>
          ))}
        </div>
      )}

      <section>
        <h2 className="mb-3 font-display text-lg font-bold">{t('adminAnnounce.title')}</h2>
        <Card className="flex flex-col gap-2">
          <input
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder={t('adminAnnounce.titlePlaceholder')}
            className="h-10 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand"
          />
          <textarea
            value={annBody}
            onChange={(e) => setAnnBody(e.target.value)}
            placeholder={t('adminAnnounce.bodyPlaceholder')}
            rows={2}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-ink outline-none focus:border-brand"
          />
          <div className="flex items-center gap-3">
            <Button
              variant="primary"
              disabled={annTitle.trim() === ''}
              loading={broadcast.isPending}
              onClick={() =>
                broadcast.mutate(
                  { title: annTitle.trim(), body: annBody.trim() },
                  {
                    onSuccess: () => {
                      setAnnTitle('');
                      setAnnBody('');
                      setAnnSent(true);
                      window.setTimeout(() => setAnnSent(false), 3000);
                    },
                  },
                )
              }
            >
              {t('adminAnnounce.send')}
            </Button>
            {annSent && <span className="text-sm text-success">{t('adminAnnounce.sent')}</span>}
          </div>
        </Card>
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-bold">{t('adminCommission.title')}</h2>
        {commission.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : commission.data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Card className="bg-ink text-white">
              <p className="text-xs text-white/70">{t('adminCommission.today')}</p>
              <p className="mt-1 text-xl font-bold text-brand">{formatDinar(commission.data.today)}</p>
            </Card>
            <Card>
              <p className="text-xs text-muted">{t('adminCommission.week')}</p>
              <p className="mt-1 text-xl font-bold">{formatDinar(commission.data.week)}</p>
            </Card>
            <Card>
              <p className="text-xs text-muted">{t('adminCommission.month')}</p>
              <p className="mt-1 text-xl font-bold">{formatDinar(commission.data.month)}</p>
            </Card>
            <Card>
              <p className="text-xs text-muted">{t('adminCommission.allTime')}</p>
              <p className="mt-1 text-xl font-bold">{formatDinar(commission.data.allTime)}</p>
            </Card>
            <Card>
              <p className="text-xs text-muted">{t('adminCommission.completedRides')}</p>
              <p className="mt-1 text-xl font-bold">{commission.data.completedRides}</p>
            </Card>
            <Card>
              <p className="text-xs text-muted">{t('adminCommission.avgCommission')}</p>
              <p className="mt-1 text-xl font-bold">{formatDinar(commission.data.avgCommission)}</p>
            </Card>
          </div>
        ) : null}
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-bold">{t('adminShifts.title')}</h2>
        {shifts.isLoading ? (
          <Skeleton className="h-24" />
        ) : shifts.data && shifts.data.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {shifts.data.map((s) => (
              <li key={s.driverId}>
                <Card className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-ink">
                      {s.fullName ?? '—'} · {s.publicId ?? '—'}
                    </p>
                    <ShiftStatus status={s.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                    <Metric label={t('adminShifts.duration')} value={`${s.durationHours.toFixed(1)} ${t('adminShifts.hours')}`} />
                    <Metric label={t('adminShifts.ridesToday')} value={String(s.ridesToday)} />
                    <Metric label={t('adminShifts.earningsToday')} value={formatDinar(s.earningsToday)} />
                    <Metric
                      label={t('adminShifts.location')}
                      value={
                        s.currentLat != null && s.currentLng != null
                          ? `${s.currentLat.toFixed(3)}, ${s.currentLng.toFixed(3)}`
                          : '—'
                      }
                    />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-muted">{t('adminShifts.none')}</p>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link to={ROUTES.admin.drivers}>
          <Card className="flex items-center justify-between transition hover:shadow-card-lg">
            <p className="font-medium">{t('adminDrivers.title')}</p>
            <span className="text-brand">←</span>
          </Card>
        </Link>
        <Link to={ROUTES.admin.customers}>
          <Card className="flex items-center justify-between transition hover:shadow-card-lg">
            <p className="font-medium">{t('adminCustomers.title')}</p>
            <span className="text-brand">←</span>
          </Card>
        </Link>
        <Link to={ROUTES.admin.pricing}>
          <Card className="flex items-center justify-between transition hover:shadow-card-lg">
            <p className="font-medium">{t('pricing.title')}</p>
            <span className="text-brand">←</span>
          </Card>
        </Link>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface px-3 py-2">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="font-semibold text-ink">{value}</p>
    </div>
  );
}

function ShiftStatus({ status }: { status: string }) {
  const { t } = useI18n();
  const offline = { label: t('driverApp.statusOffline'), cls: 'bg-danger/10 text-danger' };
  const map: Record<string, { label: string; cls: string }> = {
    online: { label: t('driverApp.statusOnline'), cls: 'bg-success/15 text-success' },
    busy: { label: t('driverApp.statusBusy'), cls: 'bg-warning/15 text-warning' },
    break: { label: t('driverApp.statusBreak'), cls: 'bg-brand/15 text-ink' },
    offline,
  };
  const s = map[status] ?? offline;
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${s.cls}`}>{s.label}</span>;
}
