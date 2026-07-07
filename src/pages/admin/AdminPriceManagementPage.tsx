import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n } from '@/i18n/I18nContext';
import {
  useAreas,
  usePricingConfig,
  useUpdatePricingConfig,
} from '@/features/customer/hooks/usePricing';
import {
  useCreateArea,
  useCreateRoute,
  useDeleteRoute,
  useRoutes,
  useUpdateRoutePrices,
} from '@/features/admin/hooks/usePriceAdmin';
import type { RouteWithAreas } from '@/types/models';
import type { PricingConfigPatch } from '@/features/customer/services/pricingConfigService';

export default function AdminPriceManagementPage() {
  const { t } = useI18n();
  const routes = useRoutes();
  const areas = useAreas();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">{t('pricing.title')}</h1>

      <PricingFormulaCard />

      <AddRouteCard />

      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted">{t('pricing.routes')}</h2>
        {routes.isLoading || areas.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : routes.data && routes.data.length > 0 ? (
          <ul className="flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {routes.data.map((route) => (
                <motion.li
                  key={route.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                >
                  <RouteRow route={route} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted">{t('pricing.empty')}</p>
        )}
      </section>

      <AddAreaCard />
    </div>
  );
}

function RouteRow({ route }: { route: RouteWithAreas }) {
  const { t } = useI18n();
  const update = useUpdateRoutePrices();
  const remove = useDeleteRoute();

  const [day, setDay] = useState(String(route.dayPrice));
  const [night, setNight] = useState(String(route.nightPrice));

  useEffect(() => {
    setDay(String(route.dayPrice));
    setNight(String(route.nightPrice));
  }, [route.dayPrice, route.nightPrice]);

  const dirty =
    Number(day) !== route.dayPrice || Number(night) !== route.nightPrice;

  return (
    <Card className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="truncate font-medium">
          {route.fromAreaName} ↔ {route.toAreaName}
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <PriceInput label={t('pricing.dayPrice')} value={day} onChange={setDay} />
        <PriceInput label={t('pricing.nightPrice')} value={night} onChange={setNight} />
        <Button
          size="sm"
          loading={update.isPending}
          disabled={!dirty || !isValid(day) || !isValid(night)}
          onClick={() =>
            update.mutate({ id: route.id, dayPrice: Number(day), nightPrice: Number(night) })
          }
        >
          {t('pricing.save')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="text-danger"
          loading={remove.isPending && remove.variables === route.id}
          onClick={() => remove.mutate(route.id)}
        >
          {t('pricing.delete')}
        </Button>
      </div>
    </Card>
  );
}

function AddRouteCard() {
  const { t } = useI18n();
  const areas = useAreas();
  const create = useCreateRoute();

  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [day, setDay] = useState('');
  const [night, setNight] = useState('');
  const [error, setError] = useState<string | null>(null);

  const valid =
    fromId && toId && fromId !== toId && isValid(day) && isValid(night);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setError(null);
    create.mutate(
      { fromAreaId: fromId, toAreaId: toId, dayPrice: Number(day), nightPrice: Number(night) },
      {
        onSuccess: () => {
          setFromId('');
          setToId('');
          setDay('');
          setNight('');
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : '';
          setError(/duplicate|unique/i.test(msg) ? t('pricing.duplicate') : t('common.somethingWrong'));
        },
      },
    );
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label={t('pricing.from')} value={fromId} onChange={setFromId} options={areas.data ?? []} />
          <Select label={t('pricing.to')} value={toId} onChange={setToId} options={areas.data ?? []} exclude={fromId} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <PriceInput label={t('pricing.dayPrice')} value={day} onChange={setDay} />
          <PriceInput label={t('pricing.nightPrice')} value={night} onChange={setNight} />
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <Button type="submit" loading={create.isPending} disabled={!valid}>
          {t('pricing.addRoute')}
        </Button>
      </form>
    </Card>
  );
}

function AddAreaCard() {
  const { t } = useI18n();
  const create = useCreateArea();
  const [name, setName] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate(name.trim(), { onSuccess: () => setName('') });
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <TextField
            label={t('pricing.areaName')}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" loading={create.isPending} disabled={!name.trim()}>
          {t('pricing.addArea')}
        </Button>
      </form>
    </Card>
  );
}

function PriceInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        step="0.100"
        min="0"
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-28 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/40"
      />
    </label>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  exclude,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; name: string }[];
  exclude?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 rounded-2xl border border-border bg-surface px-4 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/40"
      >
        <option value="">—</option>
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={o.id === exclude}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function isValid(v: string): boolean {
  const n = Number(v);
  return v.trim() !== '' && Number.isFinite(n) && n >= 0;
}

interface FormulaForm {
  baseFare: string;
  perKm: string;
  perMinute: string;
  minFare: string;
  nightMultiplier: string;
}

function PricingFormulaCard() {
  const { t } = useI18n();
  const config = usePricingConfig();
  const update = useUpdatePricingConfig();
  const [form, setForm] = useState<FormulaForm | null>(null);

  useEffect(() => {
    if (config.data) {
      setForm({
        baseFare: String(config.data.baseFare),
        perKm: String(config.data.perKm),
        perMinute: String(config.data.perMinute),
        minFare: String(config.data.minFare),
        nightMultiplier: String(config.data.nightMultiplier),
      });
    }
  }, [config.data]);

  if (config.isLoading || !form) {
    return (
      <Card>
        <Skeleton className="h-40" />
      </Card>
    );
  }

  const set = (key: keyof FormulaForm) => (v: string) => setForm({ ...form, [key]: v });
  const valid = Object.values(form).every((v) => v.trim() !== '' && Number.isFinite(Number(v)));

  function handleSave() {
    if (!form || !valid) return;
    const patch: PricingConfigPatch = {
      baseFare: Number(form.baseFare),
      perKm: Number(form.perKm),
      perMinute: Number(form.perMinute),
      minFare: Number(form.minFare),
      nightMultiplier: Number(form.nightMultiplier),
    };
    update.mutate(patch);
  }

  return (
    <Card className="flex flex-col gap-4">
      <p className="text-sm font-semibold text-muted">{t('pricing.formula')}</p>
      <div className="flex flex-wrap gap-3">
        <PriceInput label={t('pricing.baseFare')} value={form.baseFare} onChange={set('baseFare')} />
        <PriceInput label={t('pricing.perKm')} value={form.perKm} onChange={set('perKm')} />
        <PriceInput label={t('pricing.perMinute')} value={form.perMinute} onChange={set('perMinute')} />
        <PriceInput label={t('pricing.minFare')} value={form.minFare} onChange={set('minFare')} />
        <PriceInput
          label={t('pricing.nightMultiplier')}
          value={form.nightMultiplier}
          onChange={set('nightMultiplier')}
        />
      </div>
      <div>
        <Button loading={update.isPending} disabled={!valid} onClick={handleSave}>
          {t('pricing.saveFormula')}
        </Button>
      </div>
    </Card>
  );
}
