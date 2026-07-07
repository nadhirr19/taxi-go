import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useI18n } from '@/i18n/I18nContext';
import { ROUTES } from '@/config/routes';
import {
  driverRegistrationService,
  type DriverDocType,
} from '@/features/driver/services/driverRegistrationService';

type Docs = Partial<Record<DriverDocType, File | null>>;

export default function DriverRegisterPage() {
  const navigate = useNavigate();
  const { t } = useI18n();

  const [f, setF] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    licenseNumber: '',
    nationalId: '',
    vehicleType: '',
    vehicleRegistration: '',
  });
  const [docs, setDocs] = useState<Docs>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.value });
  const setDoc = (k: DriverDocType) => (e: ChangeEvent<HTMLInputElement>) =>
    setDocs({ ...docs, [k]: e.target.files?.[0] ?? null });

  const valid =
    f.firstName.trim() &&
    f.lastName.trim() &&
    /\S+@\S+\.\S+/.test(f.email) &&
    f.phone.trim() &&
    f.password.length >= 6 &&
    f.licenseNumber.trim() &&
    f.nationalId.trim() &&
    f.vehicleType.trim();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!valid) {
      setError(f.password.length < 6 ? t('auth.passwordMin') : t('common.somethingWrong'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await driverRegistrationService.register({
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        email: f.email.trim(),
        phone: f.phone.trim(),
        password: f.password,
        licenseNumber: f.licenseNumber.trim(),
        nationalId: f.nationalId.trim(),
        vehicleType: f.vehicleType.trim(),
        vehicleRegistration: f.vehicleRegistration.trim(),
        documents: docs,
      });
      navigate(ROUTES.driver.pending, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.somethingWrong'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <div className="mx-auto w-full max-w-md py-4">
        <h1 className="mb-6 text-center font-display text-2xl font-bold text-ink">
          {t('driverReg.title')}
        </h1>
        <Card>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <TextField label={t('auth.firstName')} value={f.firstName} onChange={set('firstName')} />
              <TextField label={t('auth.lastName')} value={f.lastName} onChange={set('lastName')} />
            </div>
            <TextField label={t('auth.email')} type="email" dir="ltr" value={f.email} onChange={set('email')} />
            <TextField label={t('auth.phone')} type="tel" dir="ltr" value={f.phone} onChange={set('phone')} />
            <TextField label={t('auth.password')} type="password" dir="ltr" value={f.password} onChange={set('password')} />
            <TextField label={t('driverReg.licenseNumber')} value={f.licenseNumber} onChange={set('licenseNumber')} />
            <TextField label={t('driverReg.nationalId')} value={f.nationalId} onChange={set('nationalId')} />
            <TextField label={t('driverReg.vehicleType')} value={f.vehicleType} onChange={set('vehicleType')} />
            <TextField label={t('driverReg.vehicleRegistration')} value={f.vehicleRegistration} onChange={set('vehicleRegistration')} />

            <div className="flex flex-col gap-3 rounded-2xl bg-surface p-3">
              <p className="text-sm font-semibold text-muted">{t('driverReg.documents')}</p>
              <FileField label={t('driverReg.profilePhoto')} onChange={setDoc('profile_photo')} />
              <FileField label={t('driverReg.licensePhoto')} onChange={setDoc('license')} />
              <FileField label={t('driverReg.nationalIdPhoto')} onChange={setDoc('national_id')} />
              <FileField label={t('driverReg.vehiclePhoto')} onChange={setDoc('vehicle_photo')} />
            </div>

            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="submit" fullWidth loading={busy} disabled={!valid}>
              {t('driverReg.submit')}
            </Button>
          </form>
        </Card>
        <p className="mt-5 text-center text-sm text-muted">
          {t('auth.haveAccount')}{' '}
          <Link to={ROUTES.driver.login} className="font-semibold text-brand">
            {t('auth.signIn')}
          </Link>
        </p>
      </div>
    </Screen>
  );
}

function FileField({
  label,
  onChange,
}: {
  label: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-muted">{label}</span>
      <input
        type="file"
        accept="image/*"
        onChange={onChange}
        className="text-xs text-ink file:me-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-2 file:text-brand-fg"
      />
    </label>
  );
}
