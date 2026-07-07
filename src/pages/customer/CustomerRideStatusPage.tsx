import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { StarRating } from '@/components/ui/StarRating';
import { MapView, type MapMarker } from '@/pages/shared/MapView';
import { LiveTripMap } from '@/pages/shared/LiveTripMap';
import { ChatButton } from '@/pages/shared/ChatButton';
import { CancelReasonSheet } from '@/pages/shared/CancelReasonSheet';
import { DestinationChangeSheet } from '@/pages/customer/DestinationChangeSheet';
import { StopsSheet } from '@/pages/customer/StopsSheet';
import { RoundTripSheet } from '@/pages/customer/RoundTripSheet';
import { FullScreenLoader } from '@/components/ui/FullScreenLoader';
import { useI18n } from '@/i18n/I18nContext';
import { useCancelRide, useRateRide, useRide, useRideDriver } from '@/features/ride/hooks/useRide';
import { useRideStops } from '@/features/ride/hooks/useStops';
import { useElapsed } from '@/features/ride/hooks/useElapsed';
import { subscribeToDriverLocation, type LivePosition } from '@/services/realtime';
import { playArrivalSound } from '@/utils/sound';
import { useDispatchWatchdog } from '@/features/dispatch/hooks/useDispatchWatchdog';
import { ROUTES } from '@/config/routes';
import { formatDinar } from '@/utils/money';
import type { RideStatus } from '@/types/models';

const ACTIVE: RideStatus[] = ['accepted', 'arrived', 'in_progress'];

export default function CustomerRideStatusPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useI18n();

  const ride = useRide(id);
  const driver = useRideDriver(id, ride.data ? ACTIVE.includes(ride.data.status) : false);
  const cancelRide = useCancelRide();
  const stops = useRideStops(id);
  const waitingElapsed = useElapsed(ride.data?.waitingStartedAt ?? null);
  const rateRide = useRateRide();
  const [rated, setRated] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [showDestChange, setShowDestChange] = useState(false);
  const [showStops, setShowStops] = useState(false);
  const [showRoundTrip, setShowRoundTrip] = useState(false);
  const [liveEta, setLiveEta] = useState<number | null>(null);
  const [liveDistanceKm, setLiveDistanceKm] = useState<number | null>(null);
  const [livePos, setLivePos] = useState<LivePosition | null>(null);
  const [highlightTaxi, setHighlightTaxi] = useState(false);
  const noDrivers = useDispatchWatchdog(id, ride.data?.status === 'searching');

  // Realtime driver location (broadcast) — smooth movement, no polling.
  const trackable = ride.data ? ACTIVE.includes(ride.data.status) : false;
  useEffect(() => {
    if (!id || !trackable) return;
    return subscribeToDriverLocation(id, (pos) => setLivePos(pos));
  }, [id, trackable]);

  // Arrival: play a chime + highlight the taxi when the ride becomes 'arrived'.
  const status = ride.data?.status;
  const prevStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (status === 'arrived' && prevStatus.current && prevStatus.current !== 'arrived') {
      playArrivalSound();
      setHighlightTaxi(true);
      const to = window.setTimeout(() => setHighlightTaxi(false), 5000);
      return () => window.clearTimeout(to);
    }
    prevStatus.current = status;
  }, [status]);

  if (ride.isLoading) return <FullScreenLoader />;
  if (!ride.data) {
    return (
      <Screen centered className="text-center">
        <p className="text-muted">{t('common.somethingWrong')}</p>
        <div className="mt-4">
          <Button onClick={() => navigate(ROUTES.customer.home)}>{t('errors.goHome')}</Button>
        </div>
      </Screen>
    );
  }

  const r = ride.data;
  const markers: MapMarker[] = [];
  if (r.pickupLat && r.pickupLng) markers.push({ lat: r.pickupLat, lng: r.pickupLng, kind: 'pickup' });
  if (driver.data?.currentLat && driver.data.currentLng)
    markers.push({ lat: driver.data.currentLat, lng: driver.data.currentLng, kind: 'driver' });

  const driverLoc =
    livePos != null
      ? { lat: livePos.lat, lng: livePos.lng }
      : driver.data?.currentLat != null && driver.data?.currentLng != null
        ? { lat: driver.data.currentLat, lng: driver.data.currentLng }
        : null;
  // Track toward the pickup until the trip starts, then toward the destination.
  const trackingDestination = r.status === 'in_progress';
  const target = trackingDestination
    ? r.destLat != null && r.destLng != null
      ? { lat: r.destLat, lng: r.destLng }
      : null
    : r.pickupLat != null && r.pickupLng != null
      ? { lat: r.pickupLat, lng: r.pickupLng }
      : null;

  const statusText: Record<RideStatus, string> = {
    searching: t('ride.searchingTitle'),
    accepted: t('ride.onTheWay'),
    arrived: t('ride.arrived'),
    in_progress: t('ride.inProgress'),
    completed: t('ride.completedTitle'),
    cancelled: t('ride.cancelledTitle'),
  };

  return (
    <Screen>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-ink">{statusText[r.status]}</h1>
        <span className="text-sm font-semibold text-brand">{formatDinar(r.fare)}</span>
      </div>

      {r.status === 'searching' && (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <Spinner size="lg" />
          <p className="text-sm text-muted">
            {noDrivers ? t('ride.noDrivers') : t('ride.searchingHint')}
          </p>
        </Card>
      )}

      {ACTIVE.includes(r.status) && (
        <>
          {driverLoc && target ? (
            <LiveTripMap
              driver={driverLoc}
              target={target}
              targetKind={trackingDestination ? 'destination' : 'customer'}
              heading={livePos?.heading ?? null}
              follow
              highlight={highlightTaxi}
              onEta={setLiveEta}
              onDistance={setLiveDistanceKm}
              className="aspect-[16/11] w-full"
            />
          ) : (
            <MapView markers={markers} className="aspect-[16/11] w-full" />
          )}

          {driver.data && (
            <Card className="mt-3 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-full bg-brand/15 text-lg">🚖</div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">
                  {driver.data.fullName ?? t('customer.yourTaxi')}
                  {driver.data.ratingAvg > 0 && (
                    <span className="ms-2 text-sm text-muted">★ {driver.data.ratingAvg.toFixed(1)}</span>
                  )}
                </p>
                <p className="truncate text-sm text-muted">
                  {[driver.data.vehicleColor, driver.data.vehicleType].filter(Boolean).join(' ')}
                  {driver.data.plateNumber ? ` · ${driver.data.plateNumber}` : ''}
                </p>
              </div>
              <div className="text-end">
                {liveEta !== null && (
                  <p className="text-sm font-bold text-ink" dir="ltr">
                    {liveEta} {t('customer.min')}
                  </p>
                )}
                {liveDistanceKm !== null && (
                  <p className="text-xs text-muted" dir="ltr">
                    {liveDistanceKm.toFixed(1)} {t('customer.km')}
                  </p>
                )}
              </div>
            </Card>
          )}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3">
            <Card className="flex items-center gap-4">
              {driver.data?.avatarUrl ? (
                <img
                  src={driver.data.avatarUrl}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                />
              ) : (
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand text-xl font-bold text-brand-fg">
                  {(driver.data?.fullName ?? 'ت').trim().charAt(0)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">
                  {driver.data?.fullName ?? `${t('ride.taxi')} ${driver.data?.publicId ?? '—'}`}
                </p>
                <p className="truncate text-sm text-muted">
                  {driver.data?.vehicleType ?? ''} {driver.data?.vehicleColor ?? ''} · ★{' '}
                  {driver.data?.ratingAvg?.toFixed(1) ?? '—'}
                </p>
                {driver.data?.plateNumber && (
                  <span
                    dir="ltr"
                    className="mt-1 inline-block rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-ink"
                  >
                    {driver.data.plateNumber}
                  </span>
                )}
              </div>
              <ChatButton rideId={r.id} to={`${ROUTES.customer.chat}/${r.id}`} />
            </Card>
          </motion.div>
        </>
      )}

      {r.status === 'completed' && (
        <Card className="flex flex-col items-center gap-4 py-8 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-3xl bg-success/15 text-2xl text-success">
            ✓
          </div>
          <div>
            <p className="text-sm text-muted">{t('ride.total')}</p>
            <p className="text-3xl font-bold text-ink">{formatDinar(r.fare)}</p>
            <p className="mt-2 text-sm font-medium text-ink">{t('ride.paymentMethodCash')}</p>
            <p className="text-sm text-success">{t('ride.paidCash')}</p>
          </div>
          {r.rating || rated ? (
            <p className="text-sm text-success">{t('ride.rateThanks')}</p>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <p className="text-sm text-muted">{t('ride.rate')}</p>
              <StarRating
                value={0}
                onChange={(v) => rateRide.mutate({ id: r.id, rating: v }, { onSuccess: () => setRated(true) })}
              />
            </div>
          )}
        </Card>
      )}

      {r.status === 'cancelled' && (
        <Card className="py-8 text-center text-muted">
          <p>{t('ride.cancelledTitle')}</p>
          {r.cancelReason && <p className="mt-1 text-sm">{r.cancelReason}</p>}
        </Card>
      )}

      <div className="mt-5">
        {r.waitingStartedAt && (
          <Card className="mb-3 flex items-center gap-3 border-brand bg-brand/10">
            <span className="font-mono text-lg font-bold text-ink" dir="ltr">{waitingElapsed}</span>
            <span className="text-sm font-medium text-ink">{t('waiting.waiting')}</span>
          </Card>
        )}
        {ACTIVE.includes(r.status) && r.pickupLat != null && r.pickupLng != null && (
          <div className="mb-3 flex flex-wrap gap-2">
            <Button variant="secondary" fullWidth onClick={() => setShowDestChange(true)}>
              {t('destChange.change')}
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setShowStops(true)}>
              {t('stops.manage')}
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setShowRoundTrip(true)}>
              {r.isRoundTrip ? `✓ ${t('roundTrip.manage')}` : t('roundTrip.manage')}
            </Button>
          </div>
        )}
        {(r.status === 'searching' || ACTIVE.includes(r.status)) && (
          <Button
            variant="danger"
            fullWidth
            loading={cancelRide.isPending}
            onClick={() => {
              if (r.status === 'searching') {
                cancelRide.mutate({ id: r.id, reason: 'changed_mind' });
              } else {
                setShowCancel(true);
              }
            }}
          >
            {t('ride.cancel')}
          </Button>
        )}
        {(r.status === 'completed' || r.status === 'cancelled') && (
          <Button fullWidth onClick={() => navigate(ROUTES.customer.home)}>
            {t('ride.newRide')}
          </Button>
        )}
      </div>

      {showCancel && (
        <CancelReasonSheet
          actor="customer"
          loading={cancelRide.isPending}
          onConfirm={(reason) => {
            cancelRide.mutate({ id: r.id, reason });
            setShowCancel(false);
          }}
          onClose={() => setShowCancel(false)}
        />
      )}

      {showDestChange && r.pickupLat != null && r.pickupLng != null && (
        <DestinationChangeSheet
          rideId={r.id}
          pickup={{ lat: r.pickupLat, lng: r.pickupLng }}
          onClose={() => setShowDestChange(false)}
        />
      )}

      {showStops && r.pickupLat != null && r.pickupLng != null && r.destLat != null && r.destLng != null && (
        <StopsSheet
          rideId={r.id}
          pickup={{ lat: r.pickupLat, lng: r.pickupLng }}
          destination={{ lat: r.destLat, lng: r.destLng }}
          initialStops={(stops.data ?? []).map((s) => ({
            lat: s.lat,
            lng: s.lng,
            label: s.label ?? '',
            waiting: s.waitingMinutes,
          }))}
          onClose={() => setShowStops(false)}
        />
      )}

      {showRoundTrip && r.pickupLat != null && r.pickupLng != null && r.destLat != null && r.destLng != null && (
        <RoundTripSheet
          rideId={r.id}
          pickup={{ lat: r.pickupLat, lng: r.pickupLng }}
          destination={{ lat: r.destLat, lng: r.destLng }}
          currentEnabled={r.isRoundTrip}
          currentWait={r.roundTripWaitMinutes}
          onClose={() => setShowRoundTrip(false)}
        />
      )}
    </Screen>
  );
}
