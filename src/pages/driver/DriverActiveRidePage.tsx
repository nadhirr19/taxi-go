import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FullScreenLoader } from '@/components/ui/FullScreenLoader';
import { MapView, type MapMarker } from '@/pages/shared/MapView';
import { LiveTripMap } from '@/pages/shared/LiveTripMap';
import { ChatButton } from '@/pages/shared/ChatButton';
import { CancelReasonSheet } from '@/pages/shared/CancelReasonSheet';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { useActiveRide, useDriverActions } from '@/features/driver/hooks/useDriver';
import { useRideAutomation } from '@/features/driver/hooks/useRideAutomation';
import {
  usePendingDestinationChange,
  useRespondDestinationChange,
} from '@/features/ride/hooks/useDestinationChange';
import { useRideStops } from '@/features/ride/hooks/useStops';
import { useWaiting } from '@/features/ride/hooks/useWaiting';
import { useElapsed as useSharedElapsed } from '@/features/ride/hooks/useElapsed';
import { formatDinar } from '@/utils/money';
import { ROUTES } from '@/config/routes';

/**
 * Active Ride Recovery screen.
 *
 * The active ride is read from Supabase (`useActiveRide` → rides where
 * driver_id = me and status in accepted/arrived/in_progress), so it survives an
 * app close, force-quit or phone reboot — the ride keeps running on the server
 * and is restored here (pickup, destination, passengers, fare, status and the
 * elapsed time). When no active ride remains, we return to the home screen.
 */
export default function DriverActiveRidePage() {
  const { user } = useAuth();
  const userId = user!.id;
  const { t } = useI18n();
  const activeRide = useActiveRide(userId);
  const actions = useDriverActions(userId);
  const [showCancel, setShowCancel] = useState(false);
  const pendingChange = usePendingDestinationChange(activeRide.data?.id);
  const respondChange = useRespondDestinationChange(activeRide.data?.id);
  const stops = useRideStops(activeRide.data?.id);
  const waiting = useWaiting(activeRide.data?.id);
  const waitingElapsed = useSharedElapsed(activeRide.data?.waitingStartedAt ?? null);

  const ride = activeRide.data;
  const startedFrom = ride?.startedAt ?? ride?.acceptedAt ?? ride?.requestedAt ?? null;
  const elapsed = useElapsed(startedFrom);

  // GPS-driven automatic transitions (single watch; no manual buttons).
  const { approaching, position } = useRideAutomation(ride, {
    arrived: (id) => actions.arrived.mutate(id),
    start: (id) => actions.start.mutate(id),
    complete: (id) => actions.complete.mutate(id),
  });

  if (activeRide.isLoading) return <FullScreenLoader />;
  if (!ride) return <Navigate to={ROUTES.driver.home} replace />;

  const autoStatusLabel =
    ride.status === 'accepted'
      ? t('driverApp.headingToPickup')
      : ride.status === 'arrived'
        ? t('driverApp.autoArrived')
        : ride.status === 'in_progress'
          ? approaching
            ? t('driverApp.approachingDest')
            : t('driverApp.tripStarted')
          : t('driverApp.tripCompleted');

  const markers: MapMarker[] = [];
  if (ride.pickupLat && ride.pickupLng)
    markers.push({ lat: ride.pickupLat, lng: ride.pickupLng, kind: 'pickup', label: t('driverApp.pickup') });
  if (ride.destLat && ride.destLng)
    markers.push({ lat: ride.destLat, lng: ride.destLng, kind: 'destination', label: t('driverApp.destination') });

  const trackingDestination = ride.status === 'in_progress';
  const driverPos = position ? { lat: position.lat, lng: position.lng } : null;
  const mapTarget = trackingDestination
    ? ride.destLat != null && ride.destLng != null
      ? { lat: ride.destLat, lng: ride.destLng }
      : null
    : ride.pickupLat != null && ride.pickupLng != null
      ? { lat: ride.pickupLat, lng: ride.pickupLng }
      : null;

  return (
    <Screen>
      <div className="mb-3 flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-ink">{t('driverApp.activeRide')}</h1>
        <span className="rounded-full bg-brand/15 px-3 py-1 font-mono text-sm font-semibold text-ink" dir="ltr">
          {t('driverApp.elapsed')} {elapsed}
        </span>
      </div>

      {driverPos && mapTarget ? (
        <LiveTripMap
          driver={driverPos}
          target={mapTarget}
          targetKind={trackingDestination ? 'destination' : 'customer'}
          label={trackingDestination ? undefined : t('driverApp.customerLabel')}
          heading={position?.heading ?? null}
          follow
          className="aspect-[16/10] w-full"
        />
      ) : (
        <MapView markers={markers} className="aspect-[16/10] w-full" />
      )}

      {pendingChange.data && (
        <Card className="mt-3 border-brand bg-brand/10">
          <p className="text-sm font-semibold text-ink">{t('destChange.taxiPrompt')}</p>
          <p className="mt-1 text-sm text-muted">
            {pendingChange.data.newDestLabel}
            {pendingChange.data.newFare != null && ` · ${formatDinar(pendingChange.data.newFare)}`}
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              fullWidth
              variant="primary"
              loading={respondChange.isPending}
              onClick={() => respondChange.mutate({ changeId: pendingChange.data!.id, accept: true })}
            >
              {t('destChange.accept')}
            </Button>
            <Button
              fullWidth
              variant="ghost"
              className="text-danger"
              loading={respondChange.isPending}
              onClick={() => respondChange.mutate({ changeId: pendingChange.data!.id, accept: false })}
            >
              {t('destChange.reject')}
            </Button>
          </div>
        </Card>
      )}

      <Card className="mt-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-success" />
          <span className="text-xs text-muted">{t('driverApp.pickup')}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-danger" />
          <p className="truncate text-sm font-medium text-ink">
            {ride.destLabel ?? t('driverApp.destination')}
          </p>
        </div>
        {ride.isRoundTrip && (
          <span className="mt-1 inline-block w-fit rounded-full bg-brand/15 px-2 py-0.5 text-xs font-semibold text-ink">
            ↩ {t('roundTrip.badge')} · {ride.roundTripWaitMinutes} {t('customer.min')}
          </span>
        )}
        <div className="mt-1 flex items-center gap-2 border-t border-border pt-2">
          <span className="text-sm text-muted">👤 {t('driverApp.passengers')}</span>
          <span className="text-sm font-bold text-ink">{ride.passengerCount}</span>
        </div>
        {stops.data && stops.data.length > 0 && (
          <div className="mt-2 border-t border-border pt-2">
            <p className="mb-1 text-xs font-semibold text-muted">{t('stops.title')}</p>
            <ol className="flex flex-col gap-1">
              {stops.data.map((s, i) => (
                <li key={s.id} className="flex items-center gap-2 text-sm text-ink">
                  <span className="text-brand">{i + 1}.</span>
                  <span className="truncate">{s.label}</span>
                  {s.waitingMinutes > 0 && (
                    <span className="text-xs text-muted">
                      · {s.waitingMinutes} {t('customer.min')}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
      </Card>

      <Card className="mt-3 flex items-center justify-between">
        <span className="text-sm text-muted">{t('driverApp.fare')}</span>
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold text-ink">{formatDinar(ride.fare)}</span>
          <ChatButton rideId={ride.id} to={`${ROUTES.driver.chat}/${ride.id}`} />
        </div>
      </Card>

      <div className="mt-4 flex flex-col gap-3">
        {(ride.status === 'arrived' || ride.status === 'in_progress') && (
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
            {ride.waitingStartedAt ? (
              <>
                <span className="font-mono text-lg font-bold text-ink" dir="ltr">
                  {waitingElapsed}
                </span>
                <span className="text-sm text-muted">{t('waiting.label')}</span>
                <Button
                  className="ms-auto"
                  variant="secondary"
                  loading={waiting.stop.isPending}
                  onClick={() => waiting.stop.mutate()}
                >
                  {t('waiting.stop')}
                </Button>
              </>
            ) : (
              <Button
                fullWidth
                variant="secondary"
                loading={waiting.start.isPending}
                onClick={() => waiting.start.mutate()}
              >
                ⏱ {t('waiting.start')}
              </Button>
            )}
          </div>
        )}
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-4">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-brand" />
          </span>
          <p className="text-base font-semibold text-ink">{autoStatusLabel}</p>
        </div>

        <Button
          variant="ghost"
          className="text-danger"
          loading={actions.cancel.isPending}
          onClick={() => setShowCancel(true)}
        >
          {t('ride.cancel')}
        </Button>
      </div>

      {showCancel && (
        <CancelReasonSheet
          actor="taxi"
          loading={actions.cancel.isPending}
          onConfirm={(reason) => {
            actions.cancel.mutate({ id: ride.id, reason });
            setShowCancel(false);
          }}
          onClose={() => setShowCancel(false)}
        />
      )}
    </Screen>
  );
}

/** Live-ticking elapsed time (hh:mm:ss) since the given ISO timestamp. */
function useElapsed(fromIso: string | null): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!fromIso) return '00:00';
  const secs = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
