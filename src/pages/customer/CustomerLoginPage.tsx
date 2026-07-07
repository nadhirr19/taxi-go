import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/hooks/useAuth';
import { usePostLoginRedirect } from '@/features/auth/usePostLoginRedirect';
import { useI18n } from '@/i18n/I18nContext';
import { ROUTES } from '@/config/routes';

export default function CustomerLoginPage() {
  const { t } = useI18n();
  const { signInWithEmailPassword } = useAuth();
  const redirectByRole = usePostLoginRedirect();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signInWithEmailPassword(email.trim(), password);
      const result = await redirectByRole();
      if (!result.ok) {
        setError(result.reason === 'blocked' ? t('auth.accountBlocked') : t('auth.loginUnresolved'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth.invalidCredentials'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen centered>
      <div className="mb-8 text-center">
        <h1 className="font-display text-3xl font-bold text-ink">{t('common.appName')}</h1>
        <p className="mt-2 text-muted">{t('auth.customerLogin')}</p>
      </div>
      <Card>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <TextField
            label={t('auth.email')}
            type="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField
            label={t('auth.password')}
            type="password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" fullWidth loading={busy} disabled={!email || !password}>
            {t('auth.signIn')}
          </Button>
        </form>
      </Card>
      <p className="mt-5 text-center text-sm text-muted">
        {t('auth.noAccount')}{' '}
        <Link to={ROUTES.customer.register} className="font-semibold text-brand">
          {t('auth.createAccount')}
        </Link>
      </p>
    </Screen>
  );
}
