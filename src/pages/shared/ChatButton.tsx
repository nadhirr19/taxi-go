import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useUnreadCount } from '@/features/chat/hooks/useChat';

/**
 * A chat entry button showing a live unread-message badge. Used from the
 * customer ride screen and the driver active-ride view.
 */
export function ChatButton({ rideId, to }: { rideId: string; to: string }) {
  const { user } = useAuth();
  const unread = useUnreadCount(rideId, user?.id);
  const count = unread.data ?? 0;

  return (
    <Link
      to={to}
      aria-label="chat"
      className="relative grid h-11 w-11 place-items-center rounded-2xl border border-border bg-card text-lg text-ink"
    >
      💬
      {count > 0 && (
        <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}
