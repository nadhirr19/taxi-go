import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useI18n } from '@/i18n/I18nContext';
import { routeBetween } from '@/services/osm';
import { useSetRoundTrip } from '@/features/ride/hooks/useRoundTrip';

interface Props {
  rideId: string;
  pickup: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  currentEnabled: boolean;
  currentWait: number;
  onClose: () => void;
}

const WAIT_OPTIONS = [5, 10, 15, 30, 45, 60];

/**
 * Enable / update round trip on an active ride. Computes the return leg
 * (destination → pickup) with routeBetween, then calls set_round_trip which
 * re-prices outbound + waiting + return via quote_fare.
 */
export function RoundTripSheet({ rideId, pickup, destination, currentEnabled, currentWait, onClose }: Props) {
  const { t } = useI18n();
  const setRoundTrip = useSetRoundTrip(rideId);
  const [wait, setWait] = useState(currentWait || 15);
  const [error, setError] = useState<string | null>(null);

  async function enable() {
    setError(null);
    const back = await routeBetween(destination, pickup);
    if (!back) {
      setError(t('common.somethingWrong'));
      return;
    }
    try {
      await setRoundTrip.mutateAsync({
        enabled: true,
        waitMinutes: wait,
        returnDistanceKm: Number(back.distanceKm.toFixed(2)),
        returnDurationMin: Number(back.durationMin.toFixed(2)),
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.somethingWrong'));
    }
  }

  async function disable() {
    try {
      await setRoundTrip.mutateAsync({ enabled: false, waitMinutes: 0, returnDistanceKm: 0, returnDurationMin: 0 });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.somethingWrong'));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl bg-card p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-4 font-display text-lg font-bold text-ink">{t('roundTrip.title')}</h2>

        <p className="mb-2 text-sm font-medium text-muted">{t('roundTrip.wait')}</p>
        <div className="flex flex-wrap gap-2">
          {WAIT_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setWait(m)}
              className={
                'rounded-xl border px-4 py-2 text-sm font-medium transition ' +
                (wait === m
                  ? 'border-brand bg-brand text-brand-fg'
                  : 'border-border bg-surface text-muted hover:text-ink')
              }
            >
              {m} {t('customer.min')}
            </button>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-muted">
          {t('roundTrip.custom')}
          <input
            type="number"
            min="0"
            dir="ltr"
            value={wait}
            onChange={(e) => setWait(Math.max(0, Number(e.target.value)))}
            className="h-9 w-20 rounded-lg border border-border bg-surface px-2 text-ink outline-none focus:border-brand"
          />
        </label>

        {error && <p className="mt-2 text-sm text-danger">{error}</p>}

        <div className="mt-5 flex gap-3">
          {currentEnabled ? (
            <Button variant="ghost" fullWidth className="text-danger" loading={setRoundTrip.isPending} onClick={disable}>
              {t('roundTrip.disable')}
            </Button>
          ) : (
            <Button variant="ghost" fullWidth onClick={onClose}>
              {t('common.back')}
            </Button>
          )}
          <Button fullWidth variant="primary" loading={setRoundTrip.isPending} onClick={enable}>
            {t('roundTrip.save')}
          </Button>
        </div>
      </div>
    </div>
  );
}
