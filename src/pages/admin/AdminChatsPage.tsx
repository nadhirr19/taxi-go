import { useEffect, useMemo, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n } from '@/i18n/I18nContext';
import {
  useAdminConversations,
  useAdminMessages,
  useArchiveConversation,
  useDeleteMessage,
} from '@/features/chat/hooks/useAdminChat';
import { chatService } from '@/features/chat/services/chatService';
import type { Conversation } from '@/features/chat/services/adminChatService';

export default function AdminChatsPage() {
  const { t } = useI18n();
  const conversations = useAdminConversations();
  const archive = useArchiveConversation();

  const [query, setQuery] = useState('');
  const [onlyArchived, setOnlyArchived] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const list = conversations.data ?? [];
    return list.filter((c) => {
      if (onlyArchived && !c.archived) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        (c.customerName ?? '').toLowerCase().includes(q) ||
        (c.driverPublic ?? '').toLowerCase().includes(q) ||
        c.rideId.toLowerCase().includes(q)
      );
    });
  }, [conversations.data, query, onlyArchived]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold">{t('adminChat.title')}</h1>

      <div className="flex flex-wrap gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('adminChat.search')}
          className="h-11 flex-1 rounded-xl border border-border bg-surface px-3 text-ink outline-none focus:border-brand"
        />
        <Button variant={onlyArchived ? 'primary' : 'secondary'} size="sm" onClick={() => setOnlyArchived((v) => !v)}>
          {onlyArchived ? t('adminChat.filterArchived') : t('adminChat.filterAll')}
        </Button>
      </div>

      {conversations.isLoading ? (
        <Skeleton className="h-24" />
      ) : filtered.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {filtered.map((c) => (
            <li key={c.rideId}>
              <ConversationRow
                conversation={c}
                open={active === c.rideId}
                onToggle={() => setActive((v) => (v === c.rideId ? null : c.rideId))}
                onArchive={() => archive.mutate({ rideId: c.rideId, archived: !c.archived })}
                archiving={archive.isPending}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-sm text-muted">{t('adminChat.empty')}</p>
      )}
    </div>
  );
}

function ConversationRow({
  conversation,
  open,
  onToggle,
  onArchive,
  archiving,
}: {
  conversation: Conversation;
  open: boolean;
  onToggle: () => void;
  onArchive: () => void;
  archiving: boolean;
}) {
  const { t, locale } = useI18n();

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">
            {conversation.customerName ?? '—'} · {conversation.driverPublic ?? '—'}
          </p>
          <p className="text-xs text-muted">
            {conversation.messageCount} {t('adminChat.messages')} ·{' '}
            {new Date(conversation.lastMessageAt).toLocaleString(locale, {
              dateStyle: 'short',
              timeStyle: 'short',
            })}
            {conversation.archived && ` · ${t('adminChat.archived')}`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="secondary" onClick={onArchive} loading={archiving}>
            {conversation.archived ? t('adminChat.unarchive') : t('adminChat.archive')}
          </Button>
          <Button size="sm" variant="ghost" onClick={onToggle}>
            {t('adminChat.view')}
          </Button>
        </div>
      </div>
      {open && <ConversationMessages rideId={conversation.rideId} />}
    </Card>
  );
}

function ConversationMessages({ rideId }: { rideId: string }) {
  const { t, locale } = useI18n();
  const messages = useAdminMessages(rideId);
  const del = useDeleteMessage(rideId);

  if (messages.isLoading) return <Skeleton className="h-24" />;
  if (!messages.data || messages.data.length === 0)
    return <p className="py-4 text-center text-xs text-muted">{t('adminChat.empty')}</p>;

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      {messages.data.map((m) => (
        <div key={m.id} className="flex items-start justify-between gap-3 rounded-xl bg-surface px-3 py-2">
          <div className="min-w-0">
            <p className="text-[10px] uppercase text-muted">
              {m.senderRole} ·{' '}
              {new Date(m.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
            </p>
            {m.imagePath ? <AdminImage path={m.imagePath} /> : <p className="break-words text-sm text-ink">{m.body}</p>}
          </div>
          <button
            type="button"
            onClick={() => del.mutate(m.id)}
            className="shrink-0 text-xs text-danger"
          >
            {t('adminChat.delete')}
          </button>
        </div>
      ))}
    </div>
  );
}

function AdminImage({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void chatService.imageUrl(path).then((u) => active && setUrl(u));
    return () => {
      active = false;
    };
  }, [path]);
  return url ? <img src={url} alt="" className="mt-1 max-h-40 rounded-lg" /> : null;
}
