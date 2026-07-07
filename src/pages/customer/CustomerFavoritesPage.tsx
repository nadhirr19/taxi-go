import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppScreen } from '@/layouts/AppScreen';
import { TopBar } from '@/components/ui/TopBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Skeleton } from '@/components/ui/Skeleton';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { useAuth } from '@/hooks/useAuth';
import { useI18n, type TranslationKey } from '@/i18n/I18nContext';
import {
  useAddFavorite,
  useFavorites,
  useRemoveFavorite,
} from '@/features/customer/hooks/useCustomerData';
import type { FavoriteKind } from '@/types/models';

const KIND_LABEL: Record<FavoriteKind, TranslationKey> = {
  home: 'favorites.kindHome',
  work: 'favorites.kindWork',
  family: 'favorites.kindFamily',
  custom: 'favorites.kindCustom',
};

export default function CustomerFavoritesPage() {
  return (
    <AppScreen>
      <FavoritesContent />
    </AppScreen>
  );
}

function FavoritesContent() {
  const { t } = useI18n();
  return (
    <>
      <TopBar title={t('favorites.title')} />
      <RequireAuth>
        <FavoritesList />
      </RequireAuth>
    </>
  );
}

function FavoritesList() {
  const { user } = useAuth();
  const customerId = user!.id;
  const { t } = useI18n();

  const favorites = useFavorites(customerId);
  const addFavorite = useAddFavorite(customerId);
  const removeFavorite = useRemoveFavorite(customerId);

  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [kind, setKind] = useState<FavoriteKind>('custom');

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    addFavorite.mutate(
      { label: trimmed, address: address.trim() || null, kind },
      {
        onSuccess: () => {
          setLabel('');
          setAddress('');
          setKind('custom');
        },
      },
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-4">
      <Card className="flex flex-col gap-3">
        <form onSubmit={handleAdd} className="flex flex-col gap-3">
          <TextField
            label={t('favorites.label')}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t('favorites.kindHome')}
          />
          <TextField
            label={t('favorites.address')}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {(Object.keys(KIND_LABEL) as FavoriteKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={
                  'rounded-full border px-3 py-1.5 text-sm transition ' +
                  (kind === k
                    ? 'border-brand bg-brand text-brand-fg'
                    : 'border-border bg-surface text-muted hover:text-ink')
                }
              >
                {t(KIND_LABEL[k])}
              </button>
            ))}
          </div>
          <Button
            type="submit"
            fullWidth
            loading={addFavorite.isPending}
            disabled={!label.trim()}
          >
            {t('favorites.add')}
          </Button>
        </form>
      </Card>

      {favorites.isLoading && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}

      {favorites.isError && <p className="text-sm text-danger">{t('common.somethingWrong')}</p>}

      {favorites.data && favorites.data.length === 0 && (
        <p className="py-8 text-center text-sm text-muted">{t('favorites.empty')}</p>
      )}

      <ul className="flex flex-col gap-3">
        <AnimatePresence initial={false}>
          {favorites.data?.map((place) => (
            <motion.li
              key={place.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -12 }}
            >
              <Card className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{place.label}</p>
                  <p className="truncate text-sm text-muted">
                    {t(KIND_LABEL[place.kind])}
                    {place.address ? ` · ${place.address}` : ''}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-danger"
                  loading={removeFavorite.isPending && removeFavorite.variables === place.id}
                  onClick={() => removeFavorite.mutate(place.id)}
                >
                  {t('favorites.remove')}
                </Button>
              </Card>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
