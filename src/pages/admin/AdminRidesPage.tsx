import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n } from '@/i18n/I18nContext';
import { useAdminRides } from '@/features/admin/hooks/useAdminRides';
import { formatDinar } from '@/utils/money';
import type { RideStatus } from '@/types/models';

export default function AdminRidesPage() {
  const { t, locale } = useI18n();
  const rides = useAdminRides();

  const statusLabel: Record<RideStatus, string> = {
    searching: t('adminRides.statusSearching'),
    accepted: t('adminRides.statusAccepted'),
    arrived: t('adminRides.statusArrived'),
    in_progress: t('adminRides.statusInProgress'),
    completed: t('adminRides.statusCompleted'),
    cancelled: t('adminRides.statusCancelled'),
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">{t('adminRides.title')}</h1>

      {rides.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : rides.data && rides.data.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {rides.data.map((r) => (
            <li key={r.id}>
              <Card className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{r.destLabel ?? '—'}</p>
                  <p className="text-xs text-muted">
                    {new Date(r.createdAt).toLocaleString(locale, {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}{' '}
                    · {statusLabel[r.status]}
                    {r.distanceKm != null && ` · ${r.distanceKm.toFixed(1)} ${t('customer.km')}`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end">
                  <span className="font-bold text-ink">{formatDinar(r.fare)}</span>
                  <span className="text-xs text-muted">
                    👤 {t('adminRides.passengers')}: {r.passengerCount}
                  </span>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-sm text-muted">{t('adminRides.none')}</p>
      )}
    </div>
  );
}
