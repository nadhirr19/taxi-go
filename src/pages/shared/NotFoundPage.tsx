import { useNavigate } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Button } from '@/components/ui/Button';
import { ROUTES } from '@/config/routes';
import { useI18n } from '@/i18n/I18nContext';

export default function NotFoundPage() {
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <Screen centered className="text-center">
      <p className="font-display text-7xl font-extrabold text-brand">404</p>
      <h1 className="mt-4 text-2xl font-semibold text-ink">{t('errors.notFoundTitle')}</h1>
      <p className="mt-2 text-muted">{t('errors.notFoundBody')}</p>
      <div className="mt-8">
        <Button onClick={() => navigate(ROUTES.customer.home)}>{t('errors.goHome')}</Button>
      </div>
    </Screen>
  );
}
