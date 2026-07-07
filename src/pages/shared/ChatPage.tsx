import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Screen } from '@/layouts/Screen';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/i18n/I18nContext';
import {
  useMarkChatRead,
  useMessages,
  useSendMessage,
  useTyping,
} from '@/features/chat/hooks/useChat';
import { chatService, type ChatMessage } from '@/features/chat/services/chatService';

const EMOJIS = ['🙂', '👍', '🙏', '😀', '😅', '❤️', '🚕', '📍', '⏰', '👌'];

export default function ChatPage() {
  const { id: rideId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useI18n();

  const messages = useMessages(rideId);
  const send = useSendMessage(rideId ?? '');
  const markRead = useMarkChatRead(rideId ?? '');
  const { otherTyping, notifyTyping } = useTyping(rideId, user?.id);

  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [uploading, setUploading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const markReadFn = markRead.mutate;

  // Mark the conversation read whenever new messages arrive, and scroll down.
  const count = messages.data?.length ?? 0;
  useEffect(() => {
    if (rideId && count > 0) markReadFn();
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [count, rideId, markReadFn]);

  async function handleImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !rideId) return;
    setUploading(true);
    try {
      const path = await chatService.uploadImage(rideId, file);
      send.mutate({ body: null, imagePath: path });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function submit() {
    const body = text.trim();
    if (!body) return;
    send.mutate({ body, imagePath: null });
    setText('');
    setShowEmoji(false);
  }

  return (
    <Screen className="flex h-dvh flex-col">
      <header className="mb-2 flex items-center justify-between">
        <h1 className="font-display text-lg font-bold text-ink">{t('chat.title')}</h1>
        <button type="button" onClick={() => navigate(-1)} className="text-sm text-muted">
          {t('common.back')}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        {messages.isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : messages.data && messages.data.length > 0 ? (
          <div className="flex flex-col gap-2 py-2">
            {messages.data.map((m) => (
              <Bubble key={m.id} message={m} mine={m.senderId === user?.id} readLabel={t('chat.read')} deliveredLabel={t('chat.delivered')} />
            ))}
          </div>
        ) : (
          <p className="py-16 text-center text-sm text-muted">{t('chat.empty')}</p>
        )}
        {otherTyping && <p className="px-1 py-1 text-xs text-muted">{t('chat.typing')}</p>}
        <div ref={bottomRef} />
      </div>

      {showEmoji && (
        <div className="mb-2 flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2">
          {EMOJIS.map((e) => (
            <button key={e} type="button" className="text-2xl" onClick={() => setText((v) => v + e)}>
              {e}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-t border-border pt-3">
        <button type="button" onClick={() => setShowEmoji((v) => !v)} className="grid h-10 w-10 place-items-center rounded-xl border border-border text-lg">
          😀
        </button>
        <label className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl border border-border">
          {uploading ? <Spinner size="sm" /> : '📷'}
          <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
        </label>
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            notifyTyping();
          }}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={t('chat.placeholder')}
          className="h-11 flex-1 rounded-2xl border border-border bg-surface px-4 text-ink outline-none focus:border-brand"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!text.trim() || send.isPending}
          className="grid h-11 w-11 place-items-center rounded-2xl bg-brand text-brand-fg disabled:opacity-50"
        >
          ➤
        </button>
      </div>
    </Screen>
  );
}

function Bubble({
  message,
  mine,
  readLabel,
  deliveredLabel,
}: {
  message: ChatMessage;
  mine: boolean;
  readLabel: string;
  deliveredLabel: string;
}) {
  return (
    <div className={mine ? 'flex justify-end' : 'flex justify-start'}>
      <div
        className={
          'max-w-[78%] rounded-2xl px-3 py-2 text-sm ' +
          (mine ? 'bg-brand text-brand-fg' : 'bg-card text-ink border border-border')
        }
      >
        {message.imagePath ? (
          <ChatImage path={message.imagePath} />
        ) : (
          <p className="whitespace-pre-wrap break-words">{message.body}</p>
        )}
        <div className={'mt-1 flex items-center gap-1 text-[10px] ' + (mine ? 'text-brand-fg/70' : 'text-muted')}>
          <span dir="ltr">
            {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {mine && <span>· {message.readAt ? readLabel : deliveredLabel}</span>}
        </div>
      </div>
    </div>
  );
}

function ChatImage({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void chatService.imageUrl(path).then((u) => {
      if (active) setUrl(u);
    });
    return () => {
      active = false;
    };
  }, [path]);
  if (!url) return <div className="grid h-40 w-52 place-items-center rounded-xl bg-black/10"><Spinner size="sm" /></div>;
  return <img src={url} alt="" className="max-h-60 rounded-xl" />;
}
