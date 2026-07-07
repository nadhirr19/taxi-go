import { Link } from 'react-router-dom';
import { AppScreen } from '@/layouts/AppScreen';
import { TopBar } from '@/components/ui/TopBar';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { useI18n } from '@/i18n/I18nContext';
import { useMyRides } from '@/features/ride/hooks/useRide';
import { formatDinar } from '@/utils/money';
import { ROUTES } from '@/config/routes';
import type { RideStatus } from '@/types/models';

export default function CustomerActivityPage() {
  const { t } = useI18n();
  return (
    <AppScreen>
      <TopBar title={t('activity.title')} />
      <RequireAuth>
        <RideHistory />
      </RequireAuth>
    </AppScreen>
  );
}

function RideHistory() {
  const { t, locale } = useI18n();
  const rides = useMyRides();

  const statusLabel: Record<RideStatus, string> = {
    searching: t('ride.searchingTitle'),
    accepted: t('ride.accepted'),
    arrived: t('ride.arrived'),
    in_progress: t('ride.inProgress'),
    completed: t('ride.completedTitle'),
    cancelled: t('ride.cancelledTitle'),
  };

  if (rides.isLoading) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    );
  }

  if (!rides.data || rides.data.length === 0) {
    return (
      <div className="mt-16 flex flex-col items-center text-center">
        <div className="grid h-16 w-16 place-items-center rounded-3xl bg-card text-2xl text-muted shadow-card">
          ≣
        </div>
        <p className="mt-4 font-medium text-ink">{t('activity.empty')}</p>
        <p className="mt-1 text-sm text-muted">{t('activity.emptyHint')}</p>
      </div>
    );
  }

  return (
    <ul className="mt-4 flex flex-col gap-3">
      {rides.data.map((ride) => (
        <li key={ride.id}>
          <Link to={`${ROUTES.customer.ride}/${ride.id}`}>
            <Card className="flex items-center justify-between transition hover:shadow-card-lg">
              <div className="min-w-0">
                <p className="font-medium text-ink">{statusLabel[ride.status]}</p>
                <p className="text-sm text-muted">
                  {new Date(ride.requestedAt).toLocaleString(locale, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
              <span className="font-semibold text-ink">{formatDinar(ride.fare)}</span>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
