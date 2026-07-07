import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AppScreen } from '@/layouts/AppScreen';
import { TopBar } from '@/components/ui/TopBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/contexts/ThemeContext';
import { useI18n, type Locale } from '@/i18n/I18nContext';
import { useUpdateLanguage } from '@/features/customer/hooks/useCustomerData';
import { ROUTES } from '@/config/routes';
import { env } from '@/config/env';

const LOCALES: { value: Locale; label: string }[] = [
  { value: 'ar', label: 'العربية (تونسي)' },
  { value: 'fr', label: 'Français' },
];

export default function CustomerSettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();
  const { status, user, signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  // Persist language to the profile when signed in; always update the UI.
  const updateLanguage = useUpdateLanguage(user?.id ?? '');

  function chooseLocale(next: Locale) {
    setLocale(next);
    if (status === 'authenticated' && user) {
      updateLanguage.mutate(next);
    }
  }

  async function handleSignOut() {
    await signOut();
    qc.clear();
    navigate(ROUTES.customer.home, { replace: true });
  }

  return (
    <AppScreen>
      <TopBar title={t('settings.title')} />

      <div className="mt-4 flex flex-col gap-4">
        <Card>
          <p className="mb-3 text-sm font-medium text-muted">{t('settings.language')}</p>
          <div className="flex flex-wrap gap-2">
            {LOCALES.map((l) => (
              <button
                key={l.value}
                type="button"
                onClick={() => chooseLocale(l.value)}
                className={
                  'rounded-full border px-4 py-2 text-sm transition ' +
                  (locale === l.value
                    ? 'border-brand bg-brand text-brand-fg'
                    : 'border-border bg-surface text-muted hover:text-ink')
                }
              >
                {l.label}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <p className="mb-3 text-sm font-medium text-muted">{t('settings.theme')}</p>
          <div className="flex gap-2">
            {(['light', 'dark'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={
                  'flex-1 rounded-2xl border px-4 py-3 text-sm transition ' +
                  (theme === mode
                    ? 'border-brand bg-brand text-brand-fg'
                    : 'border-border bg-surface text-muted hover:text-ink')
                }
              >
                {mode === 'dark' ? t('settings.dark') : t('settings.light')}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <p className="text-sm font-medium text-muted">{t('settings.about')}</p>
          <p className="mt-1 text-sm text-ink">
            {env.appName} · {env.serviceCity}
          </p>
          <p className="mt-0.5 text-xs text-muted">v1.0.0</p>
        </Card>

        {status === 'authenticated' && (
          <Button variant="danger" fullWidth onClick={handleSignOut}>
            {t('auth.signOut')}
          </Button>
        )}
      </div>
    </AppScreen>
  );
}
