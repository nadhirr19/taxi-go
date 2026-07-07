import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n } from '@/i18n/I18nContext';
import {
  useAdminDrivers,
  useApproveDriver,
  useReactivateDriver,
  useRejectDriver,
  useSuspendDriver,
} from '@/features/admin/hooks/useDrivers';
import type { AdminDriver } from '@/types/models';

export default function AdminDriversPage() {
  const { t } = useI18n();
  const drivers = useAdminDrivers();

  const pending = (drivers.data ?? []).filter((d) => d.approval === 'pending');
  const others = (drivers.data ?? []).filter((d) => d.approval !== 'pending');

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-2xl font-bold">{t('adminDrivers.title')}</h1>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted">{t('adminDrivers.applications')}</h2>
        {drivers.isLoading ? (
          <Skeleton className="h-24" />
        ) : pending.length > 0 ? (
          <ul className="flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {pending.map((d) => (
                <motion.li key={d.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <ApplicationRow driver={d} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-muted">{t('adminDrivers.noApplications')}</p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted">{t('adminDrivers.allDrivers')}</h2>
        {drivers.isLoading ? (
          <Skeleton className="h-24" />
        ) : others.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {others.map((d) => (
              <li key={d.id}>
                <DriverRow driver={d} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-muted">{t('adminDrivers.empty')}</p>
        )}
      </section>
    </div>
  );
}

function ApplicationRow({ driver }: { driver: AdminDriver }) {
  const { t } = useI18n();
  const approve = useApproveDriver();
  const reject = useRejectDriver();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-bold text-ink">{driver.fullName ?? '—'}</p>
          <p className="text-sm text-muted" dir="ltr">
            {driver.phoneHint ?? driver.email ?? '—'}
          </p>
        </div>
        <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
          {t('adminDrivers.pending')}
        </span>
      </div>

      {rejecting ? (
        <div className="flex flex-col gap-2">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('adminDrivers.reason')}
            className="h-11 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="danger"
              loading={reject.isPending}
              disabled={!reason.trim()}
              onClick={() => reject.mutate({ id: driver.id, reason: reason.trim() })}
            >
              {t('adminDrivers.confirm')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" loading={approve.isPending} onClick={() => approve.mutate(driver.id)}>
            {t('adminDrivers.approve')}
          </Button>
          <Button size="sm" variant="ghost" className="text-danger" onClick={() => setRejecting(true)}>
            {t('adminDrivers.reject')}
          </Button>
        </div>
      )}
    </Card>
  );
}

function DriverRow({ driver }: { driver: AdminDriver }) {
  const { t } = useI18n();
  const suspend = useSuspendDriver();
  const reactivate = useReactivateDriver();
  const [suspending, setSuspending] = useState(false);
  const [reason, setReason] = useState('');

  const isSuspended = driver.status === 'suspended';
  const isRejected = driver.approval === 'rejected';

  const badge = isRejected
    ? { label: t('adminDrivers.rejectedStatus'), cls: 'bg-danger/15 text-danger' }
    : isSuspended
      ? { label: t('adminDrivers.suspended'), cls: 'bg-ink/10 text-ink' }
      : { label: t('adminDrivers.approved'), cls: 'bg-success/15 text-success' };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-bold text-ink">{driver.publicId ?? '—'}</p>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge.cls}`}>{badge.label}</span>
          </div>
          <p className="truncate text-sm text-muted">
            {driver.fullName ?? '—'} · {driver.vehicleType ?? '—'} · ★ {driver.ratingAvg.toFixed(1)}
          </p>
        </div>
      </div>

      {!isRejected &&
        (isSuspended ? (
          <div>
            <Button size="sm" variant="secondary" loading={reactivate.isPending} onClick={() => reactivate.mutate(driver.id)}>
              {t('adminDrivers.reactivate')}
            </Button>
          </div>
        ) : suspending ? (
          <div className="flex flex-col gap-2">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('adminDrivers.reason')}
              className="h-11 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand"
            />
            <div className="flex gap-2">
              <Button size="sm" variant="danger" loading={suspend.isPending} disabled={!reason.trim()} onClick={() => suspend.mutate({ id: driver.id, reason: reason.trim() })}>
                {t('adminDrivers.confirm')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSuspending(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <Button size="sm" variant="ghost" className="text-danger" onClick={() => setSuspending(true)}>
              {t('adminDrivers.suspend')}
            </Button>
          </div>
        ))}
    </Card>
  );
}
