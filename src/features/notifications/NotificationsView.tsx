import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n, type TranslationKey } from '@/i18n/I18nContext';
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllRead,
} from '@/features/notifications/useNotifications';

const TYPE_KEY: Record<string, TranslationKey> = {
  ride_accepted: 'notif.ride_accepted',
  driver_arrived: 'notif.driver_arrived',
  ride_started: 'notif.ride_started',
  ride_completed: 'notif.ride_completed',
  ride_cancelled: 'notif.ride_cancelled',
  driver_cancelled: 'notif.driver_cancelled',
  destination_change_requested: 'notif.destination_change_requested',
  destination_change_accepted: 'notif.destination_change_accepted',
  destination_change_rejected: 'notif.destination_change_rejected',
  stops_updated: 'notif.stops_updated',
  round_trip_updated: 'notif.round_trip_updated',
  waiting_started: 'notif.waiting_started',
  waiting_charges: 'notif.waiting_charges',
  scheduled_dispatched: 'notif.scheduled_dispatched',
  scheduled_reminder: 'notif.scheduled_reminder',
  penalty_warning: 'notif.penalty_warning',
  penalty_suspended: 'notif.penalty_suspended',
  driver_approved: 'notif.driver_approved',
  driver_rejected: 'notif.driver_rejected',
  driver_suspended: 'notif.driver_suspended',
  driver_reactivated: 'notif.driver_reactivated',
  admin_announcement: 'notif.admin_announcement',
  chat_message: 'notif.chat_message',
  ride_offer: 'notif.ride_offer',
};

interface Props {
  userId: string | undefined;
  onOpenRide?: (rideId: string) => void;
}

/** Shared notification list — used by both the customer and taxi apps. */
export function NotificationsView({ userId, onOpenRide }: Props) {
  const { t, locale } = useI18n();
  const notifications = useNotifications(userId);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllRead();

  const title = (type: string, fallback: string) => {
    const key = TYPE_KEY[type];
    return key ? t(key) : fallback;
  };

  const items = notifications.data ?? [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-xl font-bold text-ink">{t('notif.title')}</h1>
        {items.some((n) => !n.read) && (
          <Button size="sm" variant="ghost" loading={markAll.isPending} onClick={() => markAll.mutate()}>
            {t('notif.markAllRead')}
          </Button>
        )}
      </div>

      {notifications.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : items.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {items.map((n) => (
            <li key={n.id}>
              <Card
                className={n.read ? 'opacity-60' : ''}
                role="button"
                onClick={() => {
                  if (!n.read) markRead.mutate(n.id);
                  if (n.rideId && onOpenRide) onOpenRide(n.rideId);
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink">{title(n.type, n.title)}</p>
                    {n.body && <p className="mt-0.5 text-sm text-muted">{n.body}</p>}
                  </div>
                  {!n.read && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />}
                </div>
                <p className="mt-2 text-xs text-muted">
                  {new Date(n.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-16 text-center text-sm text-muted">{t('notif.empty')}</p>
      )}
    </div>
  );
}
