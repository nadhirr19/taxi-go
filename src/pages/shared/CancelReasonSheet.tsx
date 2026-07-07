import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useI18n, type TranslationKey } from '@/i18n/I18nContext';

export type CancelActor = 'customer' | 'taxi';

interface ReasonOption {
  code: string;
  labelKey: TranslationKey;
}

const CUSTOMER_REASONS: ReasonOption[] = [
  { code: 'changed_mind', labelKey: 'cancelReasons.changedMind' },
  { code: 'found_another', labelKey: 'cancelReasons.foundAnother' },
  { code: 'too_long', labelKey: 'cancelReasons.tooLong' },
  { code: 'wrong_location', labelKey: 'cancelReasons.wrongLocation' },
  { code: 'other', labelKey: 'cancelReasons.other' },
];

const TAXI_REASONS: ReasonOption[] = [
  { code: 'vehicle_problem', labelKey: 'cancelReasons.vehicleProblem' },
  { code: 'emergency', labelKey: 'cancelReasons.emergency' },
  { code: 'unreachable', labelKey: 'cancelReasons.unreachable' },
  { code: 'wrong_destination', labelKey: 'cancelReasons.wrongDestination' },
  { code: 'other', labelKey: 'cancelReasons.other' },
];

interface Props {
  actor: CancelActor;
  loading?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

/**
 * Bottom-sheet reason picker shown when cancelling AFTER a taxi has accepted.
 * Emits the chosen reason code (or the free text for "other").
 */
export function CancelReasonSheet({ actor, loading, onConfirm, onClose }: Props) {
  const { t } = useI18n();
  const reasons = actor === 'customer' ? CUSTOMER_REASONS : TAXI_REASONS;
  const [selected, setSelected] = useState<string | null>(null);
  const [otherText, setOtherText] = useState('');

  const isOther = selected === 'other';
  const canConfirm = selected !== null && (!isOther || otherText.trim().length > 0);
  const finalReason = isOther ? otherText.trim() : (selected ?? '');

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-3xl bg-card p-5 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-4 font-display text-lg font-bold text-ink">{t('cancelReasons.title')}</h2>
        <div className="flex flex-col gap-2">
          {reasons.map((r) => (
            <button
              key={r.code}
              type="button"
              onClick={() => setSelected(r.code)}
              className={
                'w-full rounded-xl border px-4 py-3 text-start text-sm font-medium transition ' +
                (selected === r.code
                  ? 'border-brand bg-brand/10 text-ink'
                  : 'border-border bg-surface text-muted hover:text-ink')
              }
            >
              {t(r.labelKey)}
            </button>
          ))}
        </div>

        {isOther && (
          <textarea
            value={otherText}
            onChange={(e) => setOtherText(e.target.value)}
            placeholder={t('cancelReasons.otherPlaceholder')}
            rows={2}
            className="mt-3 w-full rounded-xl border border-border bg-surface px-3 py-2 text-ink outline-none focus:border-brand"
          />
        )}

        <div className="mt-5 flex gap-3">
          <Button variant="ghost" fullWidth onClick={onClose}>
            {t('common.back')}
          </Button>
          <Button
            fullWidth
            variant="primary"
            className="!bg-danger"
            disabled={!canConfirm}
            loading={loading}
            onClick={() => onConfirm(finalReason)}
          >
            {t('cancelReasons.confirm')}
          </Button>
        </div>
      </div>
    </div>
  );
}
