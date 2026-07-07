import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { useMyDriver } from '@/features/driver/hooks/useDriver';

/**
 * Shown to drivers whose application is pending or rejected. Approved drivers
 * are redirected away by the driver home gate.
 */
export default function DriverPendingPage() {
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  const driver = useMyDriver(user?.id);

  const rejected = driver.data?.approval === 'rejected';

  return (
    <Screen centered className="text-center">
      {driver.isLoading ? (
        <Spinner size="lg" />
      ) : (
        <Card className="flex flex-col items-center gap-4 py-10">
          <div
            className={
              'grid h-16 w-16 place-items-center rounded-3xl text-2xl ' +
              (rejected ? 'bg-danger/15 text-danger' : 'bg-warning/15 text-warning')
            }
          >
            {rejected ? '✕' : '⏳'}
          </div>
          <h1 className="font-display text-xl font-bold text-ink">
            {rejected ? t('driverPending.rejectedTitle') : t('driverPending.title')}
          </h1>
          {rejected ? (
            driver.data?.rejectionReason && (
              <p className="text-sm text-muted">
                {t('driverPending.reason')}: {driver.data.rejectionReason}
              </p>
            )
          ) : (
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted">
              {t('driverPending.body')}
            </p>
          )}
          <Button variant="ghost" onClick={() => signOut()}>
            {t('driverPending.signOut')}
          </Button>
        </Card>
      )}
    </Screen>
  );
}
