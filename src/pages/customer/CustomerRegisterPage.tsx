import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { ROUTES } from '@/config/routes';

export default function CustomerRegisterPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { signUpCustomer, signInWithEmailPassword } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const valid = firstName.trim() && lastName.trim() && /\S+@\S+\.\S+/.test(email) && password.length >= 6;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!valid) {
      setError(password.length < 6 ? t('auth.passwordMin') : t('auth.emailInvalid'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await signUpCustomer({ email: email.trim(), password, firstName: firstName.trim(), lastName: lastName.trim() });
      // If email confirmation is disabled, we can sign straight in.
      try {
        await signInWithEmailPassword(email.trim(), password);
        navigate(ROUTES.customer.home, { replace: true });
      } catch {
        setNotice(t('auth.checkEmail'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.somethingWrong'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen centered>
      <div className="mb-8 text-center">
        <h1 className="font-display text-3xl font-bold text-ink">{t('common.appName')}</h1>
        <p className="mt-2 text-muted">{t('auth.registerCustomer')}</p>
      </div>
      <Card>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <TextField label={t('auth.firstName')} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            <TextField label={t('auth.lastName')} value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <TextField label={t('auth.email')} type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField label={t('auth.password')} type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p className="text-sm text-danger">{error}</p>}
          {notice && <p className="text-sm text-success">{notice}</p>}
          <Button type="submit" fullWidth loading={busy} disabled={!valid}>
            {t('auth.createAccount')}
          </Button>
        </form>
      </Card>
      <p className="mt-5 text-center text-sm text-muted">
        {t('auth.haveAccount')}{' '}
        <Link to={ROUTES.customer.login} className="font-semibold text-brand">
          {t('auth.signIn')}
        </Link>
      </p>
    </Screen>
  );
}
