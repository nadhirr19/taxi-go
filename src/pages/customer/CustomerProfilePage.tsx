import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppScreen } from '@/layouts/AppScreen';
import { TopBar } from '@/components/ui/TopBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { Skeleton } from '@/components/ui/Skeleton';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { useCustomer, useUpdateCustomer } from '@/features/customer/hooks/useCustomerData';
import { ROUTES } from '@/config/routes';

export default function CustomerProfilePage() {
  const { t } = useI18n();
  return (
    <AppScreen>
      <TopBar title={t('profile.title')} />
      <RequireAuth>
        <ProfileForm />
      </RequireAuth>
    </AppScreen>
  );
}

function ProfileForm() {
  const { user } = useAuth();
  const userId = user!.id;
  const { t, locale } = useI18n();
  const navigate = useNavigate();

  const customer = useCustomer(userId);
  const updateCustomer = useUpdateCustomer(userId);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (customer.data) {
      setFirstName(customer.data.firstName ?? '');
      setLastName(customer.data.lastName ?? '');
    }
  }, [customer.data]);

  function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    updateCustomer.mutate(
      { firstName: firstName.trim() || null, lastName: lastName.trim() || null },
      { onSuccess: () => setSaved(true) },
    );
  }

  if (customer.isLoading) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const memberSince = customer.data
    ? new Date(customer.data.createdAt).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'long',
      })
    : '—';

  return (
    <div className="mt-4 flex flex-col gap-4">
      <Card className="grid grid-cols-3 gap-3 text-center">
        <Stat label={t('profile.reliability')} value={`${customer.data?.reliabilityScore ?? '—'}%`} />
        <Stat label={t('profile.rides')} value={`${customer.data?.rideCount ?? 0}`} />
        <Stat label={t('profile.memberSince')} value={memberSince} />
      </Card>

      <Card>
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <TextField
            label={t('profile.firstName')}
            value={firstName}
            onChange={(e) => {
              setFirstName(e.target.value);
              setSaved(false);
            }}
          />
          <TextField
            label={t('profile.lastName')}
            value={lastName}
            onChange={(e) => {
              setLastName(e.target.value);
              setSaved(false);
            }}
          />
          {user?.phone && (
            <TextField label={t('auth.phone')} value={user.phone} dir="ltr" disabled />
          )}
          {saved && <p className="text-sm text-success">{t('profile.saved')}</p>}
          <Button type="submit" fullWidth loading={updateCustomer.isPending}>
            {t('common.save')}
          </Button>
        </form>
      </Card>

      <Button variant="secondary" fullWidth onClick={() => navigate(ROUTES.customer.settings)}>
        {t('settings.title')}
      </Button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-lg font-bold text-ink">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{label}</p>
    </div>
  );
}
