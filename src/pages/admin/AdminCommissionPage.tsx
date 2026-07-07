import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n } from '@/i18n/I18nContext';
import {
  useCommissionConfig,
  useUpdateCommissionConfig,
} from '@/features/admin/hooks/useCommission';
import type { CommissionType } from '@/features/admin/services/commissionService';

export default function AdminCommissionPage() {
  const { t } = useI18n();
  const config = useCommissionConfig();
  const update = useUpdateCommissionConfig();

  const [type, setType] = useState<CommissionType>('fixed');
  const [value, setValue] = useState('1.000');

  useEffect(() => {
    if (config.data) {
      setType(config.data.type);
      setValue(String(config.data.value));
    }
  }, [config.data]);

  const numeric = Number(value);
  const valid = value.trim() !== '' && Number.isFinite(numeric) && numeric >= 0;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">{t('commission.title')}</h1>

      {config.isLoading ? (
        <Card>
          <Skeleton className="h-40" />
        </Card>
      ) : (
        <Card className="flex flex-col gap-4">
          <div>
            <p className="mb-2 text-sm font-medium text-muted">{t('commission.type')}</p>
            <div className="flex gap-2">
              {(['fixed', 'percent'] as CommissionType[]).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setType(tp)}
                  className={
                    'flex-1 rounded-xl border px-4 py-3 text-sm font-medium transition ' +
                    (type === tp
                      ? 'border-brand bg-brand text-brand-fg'
                      : 'border-border bg-surface text-muted hover:text-ink')
                  }
                >
                  {tp === 'fixed' ? t('commission.typeFixed') : t('commission.typePercent')}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">
              {t('commission.value')} {type === 'percent' ? '(%)' : '(DT)'}
            </span>
            <input
              type="number"
              inputMode="decimal"
              step={type === 'percent' ? '0.5' : '0.100'}
              min="0"
              dir="ltr"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="h-12 w-40 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/40"
            />
          </label>

          <div>
            <Button
              loading={update.isPending}
              disabled={!valid}
              onClick={() => update.mutate({ type, value: numeric })}
            >
              {t('commission.save')}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
