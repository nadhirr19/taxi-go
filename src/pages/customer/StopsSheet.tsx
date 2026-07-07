import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useI18n } from '@/i18n/I18nContext';
import { searchPlaces, routeThrough, type PlaceResult } from '@/services/osm';
import { useSaveStops } from '@/features/ride/hooks/useStops';
import type { StopInput } from '@/features/ride/services/stopsService';

interface Props {
  rideId: string;
  pickup: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  initialStops: StopInput[];
  onClose: () => void;
}

/**
 * Edit the whole ordered stop list for an active ride. Reuses osm.searchPlaces
 * for lookup and osm.routeThrough (pickup → stops → destination) to recompute
 * the total distance/duration (travel + waiting) before saving via set_ride_stops.
 */
export function StopsSheet({ rideId, pickup, destination, initialStops, onClose }: Props) {
  const { t } = useI18n();
  const save = useSaveStops(rideId);
  const [stops, setStops] = useState<StopInput[]>(initialStops);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runSearch() {
    if (query.trim().length < 2) return;
    setSearching(true);
    try {
      setResults(await searchPlaces(query));
    } finally {
      setSearching(false);
    }
  }

  function addStop(p: PlaceResult) {
    setStops((s) => [...s, { lat: p.lat, lng: p.lng, label: p.label, waiting: 0 }]);
    setResults([]);
    setQuery('');
  }
  function removeStop(i: number) {
    setStops((s) => s.filter((_, idx) => idx !== i));
  }
  function move(i: number, dir: -1 | 1) {
    setStops((s) => {
      const j = i + dir;
      if (j < 0 || j >= s.length) return s;
      const copy = [...s];
      const a = copy[i]!;
      const b = copy[j]!;
      copy[i] = b;
      copy[j] = a;
      return copy;
    });
  }
  function setWaiting(i: number, minutes: number) {
    setStops((s) => s.map((st, idx) => (idx === i ? { ...st, waiting: Math.max(0, minutes) } : st)));
  }

  async function persist() {
    setError(null);
    const path = [pickup, ...stops.map((s) => ({ lat: s.lat, lng: s.lng })), destination];
    const totals = await routeThrough(path);
    if (!totals) {
      setError(t('common.somethingWrong'));
      return;
    }
    const waitTotal = stops.reduce((sum, s) => sum + s.waiting, 0);
    try {
      await save.mutateAsync({
        stops,
        totalDistanceKm: Number(totals.distanceKm.toFixed(2)),
        totalDurationMin: Number((totals.durationMin + waitTotal).toFixed(2)),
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
        <h2 className="mb-3 font-display text-lg font-bold text-ink">{t('stops.title')}</h2>

        {stops.length > 0 && (
          <ul className="mb-3 flex flex-col gap-2">
            {stops.map((s, i) => (
              <li key={i} className="rounded-xl border border-border bg-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-ink">
                    {i + 1}. {s.label}
                  </span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => move(i, -1)} className="px-2 text-muted">↑</button>
                    <button type="button" onClick={() => move(i, 1)} className="px-2 text-muted">↓</button>
                    <button type="button" onClick={() => removeStop(i)} className="px-2 text-danger">✕</button>
                  </div>
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs text-muted">
                  {t('stops.waiting')}
                  <input
                    type="number"
                    min="0"
                    dir="ltr"
                    value={s.waiting}
                    onChange={(e) => setWaiting(i, Number(e.target.value))}
                    className="h-8 w-16 rounded-lg border border-border bg-card px-2 text-ink outline-none focus:border-brand"
                  />
                  {t('customer.min')}
                </label>
              </li>
            ))}
          </ul>
        )}

        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            placeholder={t('stops.addPlaceholder')}
            className="h-11 flex-1 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand"
          />
          <Button variant="secondary" onClick={runSearch}>
            {searching ? <Spinner /> : t('map.searching')}
          </Button>
        </div>

        {results.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1">
            {results.map((p) => (
              <li key={`${p.lat},${p.lng}`}>
                <button
                  type="button"
                  onClick={() => addStop(p)}
                  className="w-full truncate rounded-lg px-3 py-2 text-start text-sm text-ink hover:bg-surface"
                >
                  {p.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="mt-2 text-sm text-danger">{error}</p>}

        <div className="mt-4 flex gap-3">
          <Button variant="ghost" fullWidth onClick={onClose}>
            {t('common.back')}
          </Button>
          <Button fullWidth variant="primary" loading={save.isPending} onClick={persist}>
            {t('stops.save')}
          </Button>
        </div>
      </div>
    </div>
  );
}
