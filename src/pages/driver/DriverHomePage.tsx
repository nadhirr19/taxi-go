import { Link, Navigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { FullScreenLoader } from '@/components/ui/FullScreenLoader';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  useActiveRide,
  useLocationBroadcast,
  useMyDriver,
  useShiftControls,
} from '@/features/driver/hooks/useDriver';
import { useUnreadCount } from '@/features/notifications/useNotifications';
import { useMyOffers, useRespondOffer } from '@/features/dispatch/hooks/useOffers';
import { formatDinar } from '@/utils/money';
import { ROUTES } from '@/config/routes';

export default function DriverHomePage() {
  const { user } = useAuth();
  const userId = user!.id;
  const { t } = useI18n();

  const driver = useMyDriver(userId);
  const shift = useShiftControls(userId);
  const activeRide = useActiveRide(userId);

  const status = driver.data?.status ?? 'offline';
  const onShift = status === 'online' || status === 'break' || status === 'busy';
  const onBreak = status === 'break';
  const isBusy = status === 'busy' || Boolean(activeRide.data);
  useLocationBroadcast(onShift);

  if (driver.isLoading) return <FullScreenLoader />;

  // Not yet approved (or no driver record) → gated.
  if (!driver.data || driver.data.approval !== 'approved') {
    const rejected = driver.data?.approval === 'rejected';
    return (
      <Screen centered className="text-center">
        <DriverHeader />
        <div className="grid h-16 w-16 place-items-center self-center rounded-3xl bg-warning/15 text-2xl text-warning">
          ⏳
        </div>
        <p className="mt-4 font-semibold text-ink">
          {rejected ? t('driverApp.rejected') : t('driverApp.pendingApproval')}
        </p>
        {!rejected && <p className="mt-1 text-sm text-muted">{t('driverApp.pendingHint')}</p>}
      </Screen>
    );
  }

  // Active Ride Recovery: if the server says this driver has an active ride
  // (survives app close / force-quit / reboot — the state lives in Supabase),
  // skip the home screen and go straight to the active ride.
  if (activeRide.data) return <Navigate to={ROUTES.driver.active} replace />;

  return (
    <Screen>
      <DriverHeader />

      <div className="mt-2 flex justify-center">
        <StatusBadge status={status} />
      </div>

      <Card className="mt-3 grid grid-cols-2 gap-3 text-center">
        <Stat label={t('driverApp.rating')} value={`★ ${driver.data.ratingAvg.toFixed(1)}`} />
        <Stat label={t('common.appName')} value={driver.data.publicId ?? '—'} />
      </Card>

      {!onShift ? (
        <div className="mt-6">
          <Button
            size="lg"
            fullWidth
            loading={shift.start.isPending}
            onClick={() => shift.start.mutate()}
          >
            🟢 {t('driverApp.startShift')}
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-4 flex gap-3">
            <Button
              variant="secondary"
              fullWidth
              loading={shift.setBreak.isPending}
              disabled={isBusy}
              onClick={() => shift.setBreak.mutate(!onBreak)}
            >
              {onBreak ? t('driverApp.resume') : t('driverApp.takeBreak')}
            </Button>
            <Button
              variant="danger"
              fullWidth
              loading={shift.end.isPending}
              disabled={isBusy}
              onClick={() => shift.end.mutate()}
            >
              🔴 {t('driverApp.endShift')}
            </Button>
          </div>
          {isBusy && (
            <p className="mt-2 text-center text-xs text-muted">{t('driverApp.finishRideFirst')}</p>
          )}
          {status === 'online' && <IncomingRequests userId={userId} />}
          {onBreak && (
            <p className="mt-8 text-center text-sm text-muted">{t('driverApp.statusBreak')}</p>
          )}
        </>
      )}
    </Screen>
  );
}

function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const offline = { label: t('driverApp.statusOffline'), cls: 'bg-danger/10 text-danger' };
  const map: Record<string, { label: string; cls: string }> = {
    online: { label: t('driverApp.statusOnline'), cls: 'bg-success/15 text-success' },
    busy: { label: t('driverApp.statusBusy'), cls: 'bg-warning/15 text-warning' },
    break: { label: t('driverApp.statusBreak'), cls: 'bg-brand/15 text-ink' },
    offline,
  };
  const s = map[status] ?? offline;
  return <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${s.cls}`}>{s.label}</span>;
}

function IncomingRequests({ userId }: { userId: string }) {
  const { t } = useI18n();
  const offers = useMyOffers(userId, true);
  const respond = useRespondOffer(userId);

  return (
    <section className="mt-6">
      <h2 className="mb-3 text-sm font-semibold text-muted">{t('driverApp.incoming')}</h2>
      {offers.isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : offers.data && offers.data.length > 0 ? (
        <ul className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {offers.data.map((offer) => (
              <motion.li
                key={offer.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -12 }}
              >
                <Card className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-lg font-bold text-ink">{formatDinar(offer.fare)}</p>
                      <p className="text-xs text-muted">
                        {offer.isNight ? t('customer.night') : t('customer.day')}
                        {offer.distanceKm != null && ` · ${offer.distanceKm.toFixed(1)} ${t('customer.km')}`}
                      </p>
                      <p className="mt-1 text-xs font-medium text-ink">
                        👤 {t('driverApp.passengers')}: {offer.passengerCount}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      fullWidth
                      loading={respond.isPending && respond.variables?.offerId === offer.id && respond.variables.accept}
                      onClick={() => respond.mutate({ offerId: offer.id, accept: true })}
                    >
                      {t('driverApp.accept')}
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-danger"
                      loading={respond.isPending && respond.variables?.offerId === offer.id && !respond.variables.accept}
                      onClick={() => respond.mutate({ offerId: offer.id, accept: false })}
                    >
                      {t('driverApp.reject')}
                    </Button>
                  </div>
                </Card>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted">{t('driverApp.noRequests')}</p>
      )}
    </section>
  );
}

function DriverHeader() {
  const { t } = useI18n();
  const { user } = useAuth();
  const unread = useUnreadCount(user?.id);
  const { theme, toggleTheme } = useTheme();
  return (
    <header className="mb-2 flex items-center justify-between">
      <h1 className="font-display text-xl font-bold text-ink">{t('common.appName')}</h1>
      <div className="flex items-center gap-2">
        <Link
          to={ROUTES.driver.notifications}
          className="relative grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-ink"
          aria-label={t('notif.title')}
        >
          🔔
          {(unread.data ?? 0) > 0 && (
            <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-xs font-bold text-white">
              {unread.data}
            </span>
          )}
        </Link>
        <Link
          to={ROUTES.driver.earnings}
          className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-ink"
          aria-label={t('driverApp.earnings')}
        >
          ＄
        </Link>
        <Link
          to={ROUTES.driver.trips}
          className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-ink"
          aria-label={t('driverApp.trips')}
        >
          ≣
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-ink"
        >
          {theme === 'dark' ? '☾' : '☀'}
        </button>
      </div>
    </header>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-lg font-bold text-ink">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{label}</p>
    </div>
  );
}
