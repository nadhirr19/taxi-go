import { useNavigate } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import { NotificationsView } from '@/features/notifications/NotificationsView';
import { ROUTES } from '@/config/routes';

export default function CustomerNotificationsPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <Screen>
      <div className="mb-2 flex justify-end">
        <Button size="sm" variant="ghost" onClick={() => navigate(-1)}>
          {t('common.back')}
        </Button>
      </div>
      <NotificationsView
        userId={user?.id}
        onOpenRide={(rideId) => navigate(`${ROUTES.customer.ride}/${rideId}`)}
      />
    </Screen>
  );
}
