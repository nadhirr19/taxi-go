import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AppScreen } from '@/layouts/AppScreen';
import { TopBar } from '@/components/ui/TopBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { MapDestinationPicker, type RouteInfo } from '@/pages/shared/MapDestinationPicker';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/hooks/useAuth';
import { useGeolocation, isWithinServiceArea } from '@/features/customer/hooks/useGeolocation';
import { useFareQuote } from '@/features/customer/hooks/usePricing';
import { useRequestRide } from '@/features/ride/hooks/useRide';
import { formatDinar } from '@/utils/money';
import { ROUTES } from '@/config/routes';

/**
 * Customer home. Current location is the pickup; the destination is chosen on
 * Google Maps (search or tap). A driving route is drawn and its real distance
 * and time drive an automatic, server-quoted fare. There is no static
 * destination list.
 */
export default function CustomerHomePage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { status, coords, retry } = useGeolocation();
  const requestRide = useRequestRide();

  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [passengers, setPassengers] = useState(1);

  const quote = useFareQuote(route?.distanceKm ?? null, route?.durationMin ?? null);
  const outsideArea = coords ? !isWithinServiceArea(coords) : false;
  const canRequest = Boolean(route && quote.data && !outsideArea) && !requestRide.isPending;

  const handleRoute = useCallback((r: RouteInfo | null) => {
    setRoute(r);
    setError(null);
  }, []);

  function handleRequest() {
    if (!coords || !route || !quote.data) return;
    if (!user) {
      navigate(ROUTES.customer.login, { state: { from: { pathname: ROUTES.customer.home } } });
      return;
    }
    setError(null);
    requestRide.mutate(
      {
        pickup: coords,
        dest: { lat: route.destLat, lng: route.destLng },
        distanceKm: Number(route.distanceKm.toFixed(3)),
        durationMin: Number(route.durationMin.toFixed(2)),
        destLabel: route.destLabel,
        passengerCount: passengers,
      },
      {
        onSuccess: (rideId) => navigate(`${ROUTES.customer.ride}/${rideId}`),
        onError: (err) => {
          const msg = err instanceof Error ? err.message : '';
          setError(/outside service area/i.test(msg) ? t('map.outsideArea') : t('common.somethingWrong'));
        },
      },
    );
  }

  return (
    <AppScreen>
      <TopBar
        title={t('common.appName')}
        action={
          <Link
            to={ROUTES.customer.notifications}
            aria-label={t('notifications.title')}
            className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-ink transition hover:bg-surface"
          >
            🔔
          </Link>
        }
      />
      <p className="mt-3 text-sm text-muted">{t('customer.homeTitle')}</p>

      {status === 'locating' && (
        <Card className="mt-3 flex flex-col items-center gap-2 py-10 text-muted">
          <Spinner />
          <span className="text-sm">{t('customer.locating')}</span>
        </Card>
      )}

      {(status === 'denied' || status === 'unsupported') && (
        <Card className="mt-3 flex flex-col items-center gap-3 py-10 text-center text-muted">
          <p className="text-sm">{t('customer.locationDenied')}</p>
          <Button size="sm" variant="secondary" onClick={retry}>
            {t('common.retry')}
          </Button>
        </Card>
      )}

      {status === 'ready' && coords && (
        <>
          <MapDestinationPicker
            pickup={coords}
            onRoute={handleRoute}
            className="mt-3 aspect-[16/14] w-full"
          />

          <p className="mt-2 text-center text-xs text-muted">{t('customer.chooseDestOnMap')}</p>

          <AnimatePresence>
            {route && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-3"
              >
                <Card>
                  <div className="grid grid-cols-3 divide-x divide-border text-center [direction:ltr]">
                    <Metric
                      label={t('customer.distance')}
                      value={`${route.distanceKm.toFixed(1)} ${t('customer.km')}`}
                    />
                    <Metric
                      label={t('customer.eta')}
                      value={`${Math.round(route.durationMin)} ${t('customer.min')}`}
                    />
                    <Metric
                      label={t('customer.price')}
                      value={quote.data ? formatDinar(quote.data.price) : '…'}
                      highlight
                    />
                  </div>
                </Card>

                <Card className="mt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-ink">{t('customer.passengers')}</span>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setPassengers(n)}
                          aria-pressed={passengers === n}
                          className={
                            'h-10 w-10 rounded-xl border text-sm font-semibold transition ' +
                            (passengers === n
                              ? 'border-brand bg-brand text-brand-fg'
                              : 'border-border bg-surface text-muted hover:text-ink')
                          }
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-muted">{t('customer.passengersNote')}</p>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {outsideArea && (
        <p className="mt-3 rounded-2xl bg-warning/10 px-4 py-3 text-sm text-warning">
          {t('errors.outsideService')}
        </p>
      )}
      {error && (
        <p className="mt-3 rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
      )}

      <div className="mt-4">
        <Button
          size="lg"
          fullWidth
          disabled={!canRequest}
          loading={requestRide.isPending}
          onClick={handleRequest}
        >
          {t('customer.requestTaxi')}
        </Button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.customer.scheduled)}
          className="mt-3 w-full text-center text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
        >
          {t('planner.schedule')}
        </button>
      </div>
    </AppScreen>
  );
}

function Metric({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="px-2">
      <p className="text-xs text-muted">{label}</p>
      <p className={highlight ? 'text-lg font-bold text-brand' : 'text-lg font-semibold text-ink'}>
        {value}
      </p>
    </div>
  );
}
