import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FullScreenLoader } from '@/components/ui/FullScreenLoader';
import { ROUTES } from '@/config/routes';

/**
 * Wraps a customer screen that requires a signed-in account. Guests can browse
 * the app (home/search) but favorites, activity and profile need auth. Rather
 * than redirect a browsing guest away, we show an inline sign-in prompt.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();

  if (status === 'loading') return <FullScreenLoader />;

  if (status !== 'authenticated') {
    return (
      <div className="mt-10">
        <Card className="text-center">
          <h2 className="text-lg font-semibold text-ink">{t('auth.signInRequired')}</h2>
          <p className="mt-1 text-sm text-muted">{t('auth.signInPrompt')}</p>
          <div className="mt-5">
            <Button fullWidth onClick={() => navigate(ROUTES.customer.login)}>
              {t('auth.signIn')}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
