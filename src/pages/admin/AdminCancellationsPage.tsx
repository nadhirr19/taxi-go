import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n, type TranslationKey } from '@/i18n/I18nContext';
import { useAdminCancellations, useResetWarnings } from '@/features/admin/hooks/useCancellations';
import type { CancelFilter } from '@/features/admin/services/cancellationsService';

const PENALTY_KEY: Record<string, TranslationKey> = {
  none: 'adminCancellations.penaltyNone',
  warning: 'adminCancellations.penaltyWarning',
  suspended: 'adminCancellations.penaltySuspended',
  admin_review: 'adminCancellations.penaltyReview',
  banned: 'adminCancellations.penaltyBanned',
};

export default function AdminCancellationsPage() {
  const { t, locale } = useI18n();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CancelFilter>('all');
  const list = useAdminCancellations(search, filter);
  const reset = useResetWarnings();

  const rows = useMemo(() => list.data ?? [], [list.data]);

  function exportCsv() {
    const header = ['ride_id', 'cancelled_by', 'reason', 'after_acceptance', 'date', 'customer', 'taxi', 'warnings', 'penalty'];
    const lines = rows.map((r) =>
      [r.rideId, r.cancelledBy, r.reason ?? '', r.afterAcceptance, r.createdAt, r.customerName ?? '', r.taxiName ?? '', r.actorWarnings, r.actorPenalty]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cancellations.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const penaltyLabel = (p: string) => t(PENALTY_KEY[p] ?? 'adminCancellations.penaltyNone');
  const filters: CancelFilter[] = ['all', 'customer', 'driver'];
  const filterLabel: Record<CancelFilter, TranslationKey> = {
    all: 'adminCancellations.filterAll',
    customer: 'adminCancellations.filterCustomer',
    driver: 'adminCancellations.filterTaxi',
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">{t('adminCancellations.title')}</h1>
        <Button variant="secondary" onClick={exportCsv} disabled={rows.length === 0}>
          {t('adminCancellations.export')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('adminCancellations.search')}
          className="h-10 flex-1 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand"
        />
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={
              'rounded-xl border px-3 py-2 text-sm font-medium transition ' +
              (filter === f
                ? 'border-brand bg-brand text-brand-fg'
                : 'border-border bg-surface text-muted hover:text-ink')
            }
          >
            {t(filterLabel[f])}
          </button>
        ))}
      </div>

      {list.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">{t('adminCancellations.none')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-ink">
                    {r.cancelledBy === 'customer'
                      ? t('adminCancellations.customer')
                      : t('adminCancellations.taxi')}
                  </span>
                  <span className="text-xs text-muted">
                    {new Date(r.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
                <p className="text-sm font-medium text-ink">
                  {r.customerName || r.customerPhone || '—'}
                  {r.taxiName ? ` · ${r.taxiName}` : ''}
                </p>
                <p className="text-sm text-muted">
                  {t('adminCancellations.reason')}: {r.reason ?? '—'}
                  {r.afterAcceptance ? ` · ${t('adminCancellations.afterAccept')}` : ''}
                </p>
                <div className="flex items-center justify-between border-t border-border pt-2">
                  <span className="text-sm text-ink">
                    {t('adminCancellations.warnings')}: <strong>{r.actorWarnings}</strong> ·{' '}
                    {t('adminCancellations.penalty')}: {penaltyLabel(r.actorPenalty)}
                  </span>
                  <Button
                    variant="ghost"
                    className="text-xs"
                    loading={reset.isPending}
                    disabled={!r.actorId}
                    onClick={() => {
                      if (r.actorId) reset.mutate(r.actorId);
                    }}
                  >
                    {t('adminCancellations.reset')}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
