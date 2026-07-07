import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n } from '@/i18n/I18nContext';
import { useAdminCustomers } from '@/features/admin/hooks/useCustomers';

export default function AdminCustomersPage() {
  const { t, locale } = useI18n();
  const customers = useAdminCustomers();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">{t('adminCustomers.title')}</h1>

      {customers.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : customers.data && customers.data.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {customers.data.map((c) => (
            <li key={c.id}>
              <Card className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-ink">
                    {[c.firstName, c.lastName].filter(Boolean).join(' ') || '—'}
                  </p>
                  <p className="text-sm text-muted">
                    {new Date(c.createdAt).toLocaleDateString(locale, { dateStyle: 'medium' })}
                  </p>
                </div>
                <span className="text-sm text-muted">
                  {c.rideCount} {t('adminCustomers.rides')}
                </span>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-sm text-muted">{t('adminCustomers.empty')}</p>
      )}
    </div>
  );
}
