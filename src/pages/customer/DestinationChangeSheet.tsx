import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { MapDestinationPicker, type RouteInfo } from '@/pages/shared/MapDestinationPicker';
import { useI18n } from '@/i18n/I18nContext';
import { useRequestDestinationChange } from '@/features/ride/hooks/useDestinationChange';

interface Props {
  rideId: string;
  pickup: { lat: number; lng: number };
  onClose: () => void;
}

/**
 * Bottom sheet letting the customer pick a new destination on an active ride.
 * Reuses MapDestinationPicker for search + routing, then calls the RPC which
 * recomputes the fare server-side and asks the taxi to approve.
 */
export function DestinationChangeSheet({ rideId, pickup, onClose }: Props) {
  const { t } = useI18n();
  const request = useRequestDestinationChange(rideId);
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!route) return;
    setError(null);
    try {
      await request.mutateAsync({
        rideId,
        destLat: route.destLat,
        destLng: route.destLng,
        destLabel: route.destLabel,
        distanceKm: Number(route.distanceKm.toFixed(2)),
        durationMin: Number(route.durationMin.toFixed(2)),
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.somethingWrong'));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-5 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-3 font-display text-lg font-bold text-ink">{t('destChange.title')}</h2>
        <MapDestinationPicker pickup={pickup} onRoute={setRoute} className="aspect-square w-full" />

        {route && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-surface px-4 py-3">
            <span className="text-sm text-muted">{route.destLabel}</span>
            <span className="font-bold text-ink" dir="ltr">
              {route.distanceKm.toFixed(1)} {t('customer.km')}
            </span>
          </div>
        )}
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}

        <div className="mt-4 flex gap-3">
          <Button variant="ghost" fullWidth onClick={onClose}>
            {t('common.back')}
          </Button>
          <Button
            fullWidth
            variant="primary"
            disabled={!route}
            loading={request.isPending}
            onClick={submit}
          >
            {t('destChange.send')}
          </Button>
        </div>
      </div>
    </div>
  );
}
