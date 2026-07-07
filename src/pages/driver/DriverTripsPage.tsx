import { useNavigate } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { useMyTrips } from '@/features/driver/hooks/useDriver';
import { formatDinar } from '@/utils/money';
import { ROUTES } from '@/config/routes';
import type { RideStatus } from '@/types/models';

export default function DriverTripsPage() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const trips = useMyTrips(user?.id);

  const statusLabel: Record<RideStatus, string> = {
    searching: t('ride.searchingTitle'),
    accepted: t('ride.accepted'),
    arrived: t('ride.arrived'),
    in_progress: t('ride.inProgress'),
    completed: t('ride.completedTitle'),
    cancelled: t('ride.cancelledTitle'),
  };

  return (
    <Screen>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-ink">{t('driverApp.trips')}</h1>
        <Button size="sm" variant="ghost" onClick={() => navigate(ROUTES.driver.home)}>
          {t('common.back')}
        </Button>
      </div>

      {trips.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : trips.data && trips.data.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {trips.data.map((ride) => (
            <li key={ride.id}>
              <Card className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-ink">{statusLabel[ride.status]}</p>
                    <p className="text-sm text-muted">
                      {new Date(ride.requestedAt).toLocaleString(locale, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>
                  <span className="font-semibold text-ink" dir="ltr">{formatDinar(ride.fare)}</span>
                </div>
                {ride.status === 'completed' && ride.ownerCommission != null && (
                  <div className="flex flex-col gap-1 border-t border-border pt-2 text-sm">
                    <Row label={t('commission.ridePrice')} value={formatDinar(ride.fare)} />
                    <Row
                      label={t('commission.platformCommission')}
                      value={`−${formatDinar(ride.ownerCommission)}`}
                      danger
                    />
                    <Row
                      label={t('commission.yourEarnings')}
                      value={formatDinar(ride.driverEarnings ?? ride.fare - ride.ownerCommission)}
                      strong
                    />
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-16 text-center text-sm text-muted">{t('driverApp.noTrips')}</p>
      )}
    </Screen>
  );
}

function Row({
  label,
  value,
  danger,
  strong,
}: {
  label: string;
  value: string;
  danger?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted">{label}</span>
      <span
        dir="ltr"
        className={
          (danger ? 'text-danger ' : strong ? 'text-ink ' : 'text-ink ') +
          (strong ? 'font-bold' : 'font-medium')
        }
      >
        {value}
      </span>
    </div>
  );
}
