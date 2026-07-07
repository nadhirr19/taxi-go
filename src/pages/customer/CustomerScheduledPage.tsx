import { useState } from 'react';
import { Screen } from '@/layouts/Screen';
import { TopBar } from '@/components/ui/TopBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { MapDestinationPicker, type RouteInfo } from '@/pages/shared/MapDestinationPicker';
import { useI18n, type TranslationKey } from '@/i18n/I18nContext';
import { useGeolocation } from '@/features/customer/hooks/useGeolocation';
import {
  useScheduledRides,
  useCreateScheduledRide,
  useCancelScheduledRide,
} from '@/features/ride/hooks/useScheduled';

const STATUS_KEY: Record<string, TranslationKey> = {
  scheduled: 'planner.statusScheduled',
  dispatched: 'planner.statusDispatched',
  cancelled: 'planner.statusCancelled',
};

export default function CustomerScheduledPage() {
  const { t, locale } = useI18n();
  const geo = useGeolocation();
  const list = useScheduledRides();
  const create = useCreateScheduledRide();
  const cancel = useCancelScheduledRide();

  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [when, setWhen] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [roundTrip, setRoundTrip] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickup = geo.coords;

  async function submit() {
    setError(null);
    if (!pickup) {
      setError(t('planner.needLocation'));
      return;
    }
    if (!route) {
      setError(t('planner.chooseDest'));
      return;
    }
    const at = new Date(when);
    if (!when || Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
      setError(t('planner.future'));
      return;
    }
    try {
      await create.mutateAsync({
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        pickupLabel: t('customer.yourLocation'),
        destLat: route.destLat,
        destLng: route.destLng,
        destLabel: route.destLabel,
        distanceKm: Number(route.distanceKm.toFixed(2)),
        durationMin: Number(route.durationMin.toFixed(2)),
        passengerCount: passengers,
        isRoundTrip: roundTrip,
        scheduledAt: at.toISOString(),
      });
      setRoute(null);
      setWhen('');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.somethingWrong'));
    }
  }

  return (
    <Screen>
      <TopBar title={t('planner.title')} />

      <Card className="mt-2 flex flex-col gap-3">
        {pickup ? (
          <MapDestinationPicker pickup={pickup} onRoute={setRoute} className="aspect-square w-full" />
        ) : (
          <div className="flex h-40 items-center justify-center">
            <Spinner />
          </div>
        )}

        <label className="flex flex-col gap-1 text-sm text-muted">
          {t('planner.when')}
          <input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className="h-11 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand"
          />
        </label>

        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">{t('customer.passengers')}</span>
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPassengers(n)}
                className={
                  'h-9 w-9 rounded-lg border text-sm font-semibold transition ' +
                  (passengers === n
                    ? 'border-brand bg-brand text-brand-fg'
                    : 'border-border bg-surface text-muted')
                }
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between text-sm text-ink">
          {t('roundTrip.title')}
          <input type="checkbox" checked={roundTrip} onChange={(e) => setRoundTrip(e.target.checked)} />
        </label>

        {error && <p className="text-sm text-danger">{error}</p>}
        <Button variant="primary" loading={create.isPending} onClick={submit}>
          {t('planner.create')}
        </Button>
      </Card>

      <h2 className="mt-6 mb-2 font-display text-lg font-bold text-ink">{t('planner.upcoming')}</h2>
      {list.isLoading ? (
        <Spinner />
      ) : list.data && list.data.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {list.data.map((s) => (
            <li key={s.id}>
              <Card className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{s.destLabel}</p>
                  <p className="text-xs text-muted">
                    {new Date(s.scheduledAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })}
                    {' · '}
                    {t(STATUS_KEY[s.status] ?? 'planner.statusScheduled')}
                    {s.isRoundTrip ? ` · ${t('roundTrip.badge')}` : ''}
                  </p>
                </div>
                {s.status === 'scheduled' && (
                  <Button
                    variant="ghost"
                    className="text-danger"
                    loading={cancel.isPending}
                    onClick={() => cancel.mutate(s.id)}
                  >
                    {t('planner.cancel')}
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted">{t('planner.none')}</p>
      )}
    </Screen>
  );
}
