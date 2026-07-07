import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { useMyTrips } from '@/features/driver/hooks/useDriver';
import { useTodaySummary } from '@/features/driver/hooks/useTodaySummary';
import { formatDinar } from '@/utils/money';
import { ROUTES } from '@/config/routes';

/** Driver earnings, computed from completed rides (all fares paid in cash). */
export default function DriverEarningsPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const trips = useMyTrips(user?.id);
  const today = useTodaySummary(Boolean(user?.id));

  const totals = useMemo(() => {
    const completed = (trips.data ?? []).filter((r) => r.status === 'completed');
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfToday - ((now.getDay() + 6) % 7) * 86_400_000;

    let today = 0;
    let week = 0;
    let total = 0;
    for (const r of completed) {
      const at = new Date(r.completedAt ?? r.requestedAt).getTime();
      total += r.fare;
      if (at >= startOfWeek) week += r.fare;
      if (at >= startOfToday) today += r.fare;
    }
    return { today, week, total, count: completed.length };
  }, [trips.data]);

  return (
    <Screen>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-ink">{t('driverApp.earnings')}</h1>
        <Button size="sm" variant="ghost" onClick={() => navigate(ROUTES.driver.home)}>
          {t('common.back')}
        </Button>
      </div>

      {trips.isLoading ? (
        <Skeleton className="h-40" />
      ) : (
        <>
          <Card className="flex flex-col gap-2 bg-ink py-6 text-white">
            <span className="text-center text-sm opacity-70">{t('driverApp.today')}</span>
            <div className="flex items-center justify-between px-2">
              <span className="text-sm opacity-80">{t('commission.todayGross')}</span>
              <span className="font-semibold" dir="ltr">{formatDinar(today.data?.gross ?? 0)}</span>
            </div>
            <div className="flex items-center justify-between px-2">
              <span className="text-sm opacity-80">{t('commission.todayCommission')}</span>
              <span className="font-semibold text-danger" dir="ltr">
                −{formatDinar(today.data?.commission ?? 0)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between border-t border-white/15 px-2 pt-2">
              <span className="text-sm">{t('commission.todayNet')}</span>
              <span className="text-2xl font-bold text-brand" dir="ltr">
                {formatDinar(today.data?.net ?? 0)}
              </span>
            </div>
          </Card>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Card className="text-center">
              <p className="text-xs text-muted">{t('driverApp.week')}</p>
              <p className="mt-1 text-xl font-bold text-ink">{formatDinar(totals.week)}</p>
            </Card>
            <Card className="text-center">
              <p className="text-xs text-muted">{t('driverApp.total')}</p>
              <p className="mt-1 text-xl font-bold text-ink">{formatDinar(totals.total)}</p>
            </Card>
          </div>
          <Card className="mt-3 flex items-center justify-between">
            <span className="text-sm text-muted">{t('driverApp.completedTrips')}</span>
            <span className="font-bold text-ink">{totals.count}</span>
          </Card>
        </>
      )}
    </Screen>
  );
}
