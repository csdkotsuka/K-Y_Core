import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Paperclip,
  Search,
  Send,
  Smile,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { EMOJI_CATEGORIES, REACTION_GIFS } from '../lib/emojiCatalog';
import { markMessagesAsRead } from '../lib/messageService';
import type { ChatMessage, MessageLocation } from '../types/message';

const QUICK_REACTIONS = [
  '❤️',
  '😂',
  '👍',
  '🥹',
  '👏',
  '✨',
  '😍',
  '🙏',
  '😘',
  '🤗',
  '😢',
  '🫶',
] as const;

function resolveSenderDisplayName(msg: ChatMessage): string {
  if (msg.senderName === 'ゆう' || msg.senderName === 'かずひろ') {
    return msg.senderName;
  }
  const combined = `${msg.senderName || ''} ${msg.senderEmail || ''}`.toLowerCase();
  if (/yu|yuko|naito|裕|ゆう/.test(combined)) return 'ゆう';
  if (/kazuhiro|kotsuka|和宏|かずひろ/.test(combined)) return 'かずひろ';
  return msg.senderName || 'メンバー';
}

interface MessagesViewProps {
  currentUid: string;
  messages: ChatMessage[];
  scrollToBottomTrigger?: number;
  onSendMessage: (
    text: string,
    file?: File | null,
    gifUrl?: string,
    options?: { location?: MessageLocation; expiresAt?: number }
  ) => Promise<void>;
  onDeleteMessage: (msg: ChatMessage) => Promise<void>;
  onToggleReaction: (msg: ChatMessage, emoji: string) => Promise<void>;
}

function formatTimeHm(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
    2,
    '0'
  )}`;
}

function formatDateLabel(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MessagesView({
  currentUid,
  messages,
  scrollToBottomTrigger = 0,
  onSendMessage,
  onDeleteMessage,
  onToggleReaction,
}: MessagesViewProps) {
  const [reactionMenuMsgId, setReactionMenuMsgId] = useState<string | null>(null);
  const DRAFT_KEY = 'ky_core_message_draft_v1';
  const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

  const [text, setText] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return '';
      const parsed = JSON.parse(raw) as { text?: string; savedAt?: number };
      if (
        typeof parsed?.text === 'string' &&
        typeof parsed?.savedAt === 'number' &&
        Date.now() - parsed.savedAt <= DRAFT_TTL_MS
      ) {
        return parsed.text;
      }
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore storage errors
    }
    return '';
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFilePreviewUrl, setSelectedFilePreviewUrl] = useState<string | null>(null);
  const [attachmentExpirePreset, setAttachmentExpirePreset] = useState<
    'none' | '24h' | '3d' | '7d' | 'custom'
  >('none');
  const [attachmentExpireCustom, setAttachmentExpireCustom] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (text) {
        window.localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ text, savedAt: Date.now() })
        );
      } else {
        window.localStorage.removeItem(DRAFT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [text]);

  useEffect(() => {
    if (!selectedFile) {
      setSelectedFilePreviewUrl(null);
      return;
    }
    const looksLikeImage =
      selectedFile.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(selectedFile.name);
    if (!looksLikeImage) {
      setSelectedFilePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setSelectedFilePreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);
  const [sendingLocation, setSendingLocation] = useState(false);
  const [copiedLocId, setCopiedLocId] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [deleteTargetMsg, setDeleteTargetMsg] = useState<ChatMessage | null>(null);
  const [deletingMsg, setDeletingMsg] = useState(false);
  const [longPressMsgId, setLongPressMsgId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'emoji' | 'gif'>('emoji');
  const [emojiCategory, setEmojiCategory] = useState<string>('popular');
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);
  const [gifQuery, setGifQuery] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const reactionMenuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLTextAreaElement | null>(null);
  const composerRef = useRef<HTMLFormElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!reactionMenuMsgId) return;
    const id = window.requestAnimationFrame(() => {
      reactionMenuRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
    return () => window.cancelAnimationFrame(id);
  }, [reactionMenuMsgId]);

  const initialScrollDoneRef = useRef(false);

  useEffect(() => {
    if (messages.length === 0) return;
    const isInitial = !initialScrollDoneRef.current;
    initialScrollDoneRef.current = true;
    const id = window.requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({
        behavior: isInitial ? 'auto' : 'smooth',
        block: 'end',
      });
    });
    return () => window.cancelAnimationFrame(id);
  }, [messages.length]);

  useEffect(() => {
    if (!scrollToBottomTrigger || messages.length === 0) return;
    const scrollToBottom = () => {
      bottomRef.current?.scrollIntoView({
        behavior: 'auto',
        block: 'end',
      });
    };
    const raf1 = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(scrollToBottom);
      rafIds.push(raf2);
    });
    const rafIds: number[] = [raf1];
    const timerId = window.setTimeout(scrollToBottom, 120);
    return () => {
      for (const id of rafIds) window.cancelAnimationFrame(id);
      window.clearTimeout(timerId);
    };
  }, [scrollToBottomTrigger, messages.length]);

  useEffect(() => {
    if (!currentUid) return;
    const unreadIds = messages
      .filter(
        (m) =>
          m.senderUid !== currentUid &&
          !(Array.isArray(m.readBy) && m.readBy.includes(currentUid))
      )
      .map((m) => m.id);
    if (unreadIds.length > 0) {
      void markMessagesAsRead(unreadIds, currentUid);
    }
  }, [messages, currentUid]);

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
    setLongPressMsgId(null);
  };

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing && e.keyCode !== 229) {
        setPickerOpen(false);
      }
    };
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (composerRef.current && !composerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [pickerOpen]);

  const filteredGifs = useMemo(() => {
    const q = gifQuery.trim().toLowerCase();
    if (!q || q.startsWith('http://') || q.startsWith('https://')) {
      return REACTION_GIFS;
    }
    return REACTION_GIFS.filter(
      (g) =>
        g.label.toLowerCase().includes(q) ||
        g.keywords.some((kw) => kw.toLowerCase().includes(q))
    );
  }, [gifQuery]);

  const isCustomGifUrl = /^https?:\/\/.+/i.test(gifQuery.trim());

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    setAttachmentExpirePreset('none');
    setAttachmentExpireCustom('');
    e.target.value = '';
  };

  const resolveAttachmentExpiresAt = (): number | undefined => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) return undefined;
    const now = Date.now();
    if (attachmentExpirePreset === '24h') return now + 24 * 60 * 60 * 1000;
    if (attachmentExpirePreset === '3d') return now + 3 * 24 * 60 * 60 * 1000;
    if (attachmentExpirePreset === '7d') return now + 7 * 24 * 60 * 60 * 1000;
    if (attachmentExpirePreset === 'custom' && attachmentExpireCustom) {
      const ts = new Date(attachmentExpireCustom).getTime();
      if (Number.isFinite(ts) && ts > now) return ts;
    }
    return undefined;
  };

  const handleInsertEmoji = (emoji: string) => {
    const input = textInputRef.current;
    if (input && typeof input.selectionStart === 'number' && typeof input.selectionEnd === 'number') {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const next = text.slice(0, start) + emoji + text.slice(end);
      setText(next);
      requestAnimationFrame(() => {
        input.focus();
        const pos = start + emoji.length;
        input.setSelectionRange(pos, pos);
      });
    } else {
      setText((prev) => prev + emoji);
    }
    setRecentEmojis((prev) => [emoji, ...prev.filter((e) => e !== emoji)].slice(0, 16));
  };

  const handleSendGif = async (url: string) => {
    if (sending) return;
    setSendError(null);
    setSending(true);
    try {
      await onSendMessage('', null, url);
      setPickerOpen(false);
      setGifQuery('');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'GIFの送信に失敗しました。');
    } finally {
      setSending(false);
    }
  };

  const handleSendLocation = async () => {
    if (sending || sendingLocation) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setSendError('この端末・ブラウザでは位置情報（GPS）が利用できません。');
      return;
    }
    setSendError(null);
    setSendingLocation(true);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 0,
        });
      });
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const accuracy = Math.round(pos.coords.accuracy);
      const mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
      await onSendMessage(`📍 いまここ！\n${mapUrl}`, null, undefined, {
        location: { lat, lng, accuracy, mapUrl },
      });
      setPickerOpen(false);
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err) {
        const geoErr = err as GeolocationPositionError;
        if (geoErr.code === 1) {
          setSendError('位置情報の利用が許可されていません。ブラウザや端末の設定をご確認ください。');
        } else if (geoErr.code === 2) {
          setSendError('現在地を取得できませんでした。電波状況をご確認ください。');
        } else if (geoErr.code === 3) {
          setSendError('現在地の取得がタイムアウトしました。もう一度お試しください。');
        } else {
          setSendError('現在地の取得に失敗しました。');
        }
      } else {
        setSendError(err instanceof Error ? err.message : '現在地の送信に失敗しました。');
      }
    } finally {
      setSendingLocation(false);
    }
  };

  const handleCopyLocationUrl = async (msgId: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLocId(msgId);
      setTimeout(() => setCopiedLocId((prev) => (prev === msgId ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if ((!text.trim() && !selectedFile) || sending) return;
    if (
      selectedFile?.type.startsWith('image/') &&
      attachmentExpirePreset === 'custom'
    ) {
      const customTs = attachmentExpireCustom
        ? new Date(attachmentExpireCustom).getTime()
        : NaN;
      if (!Number.isFinite(customTs) || customTs <= Date.now()) {
        setSendError('消去日時は現在より後の日時を指定してください。');
        return;
      }
    }
    setSendError(null);
    setSending(true);
    try {
      const expiresAt = resolveAttachmentExpiresAt();
      await onSendMessage(text, selectedFile, undefined, { expiresAt });
      setText('');
      setSelectedFile(null);
      setAttachmentExpirePreset('none');
      setAttachmentExpireCustom('');
      setPickerOpen(false);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : '送信に失敗しました。');
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    const el = textInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [text]);

  const handleConfirmDelete = async () => {
    if (!deleteTargetMsg || deletingMsg) return;
    setDeletingMsg(true);
    try {
      await onDeleteMessage(deleteTargetMsg);
      setDeleteTargetMsg(null);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : '削除に失敗しました。');
    } finally {
      setDeletingMsg(false);
    }
  };

  let lastDateLabel = '';

  return (
    <div className="-mx-1.5 flex flex-col pb-2">
      {sendError && (
        <div
          role="alert"
          className="mb-3 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700"
        >
          {sendError}
        </div>
      )}

      {/* メッセージ一覧 */}
      <div className="space-y-3">
        {messages.length === 0 ? (
          <div className="liquid-glass rounded-3xl p-8 text-center text-sm font-bold text-slate-500">
            まだメッセージはありません。下の欄から送信できます。
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderUid === currentUid;
            const isRead =
              isMine &&
              Array.isArray(msg.readBy) &&
              msg.readBy.some((uid) => uid !== msg.senderUid);
            const isPressing = longPressMsgId === msg.id;
            const dateLabel = formatDateLabel(msg.createdAt);
            const showDate = dateLabel !== lastDateLabel;
            lastDateLabel = dateLabel;

            return (
              <div key={msg.id}>
                {showDate && (
                  <div className="my-3 text-center">
                    <span className="rounded-full bg-slate-900/10 px-3 py-1 text-[11px] font-extrabold text-slate-600">
                      {dateLabel}
                    </span>
                  </div>
                )}

                <div
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  {!isMine && (
                    <span className="mb-1 ml-1 text-[11px] font-extrabold text-slate-500">
                      {resolveSenderDisplayName(msg)}
                    </span>
                  )}

                  <div
                    className={`flex max-w-[92%] items-end gap-1.5 ${
                      isMine ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <div
                      onPointerDown={(e) => {
                        if (e.button !== 0 && e.pointerType === 'mouse') return;
                        cancelLongPress();
                        setLongPressMsgId(msg.id);
                        longPressOriginRef.current = {
                          x: e.clientX,
                          y: e.clientY,
                        };
                        longPressTimerRef.current = window.setTimeout(() => {
                          longPressTimerRef.current = null;
                          longPressOriginRef.current = null;
                          setLongPressMsgId(null);
                          setReactionMenuMsgId(msg.id);
                        }, 450);
                      }}
                      onPointerMove={(e) => {
                        const origin = longPressOriginRef.current;
                        if (!origin) return;
                        if (
                          Math.abs(e.clientX - origin.x) > 10 ||
                          Math.abs(e.clientY - origin.y) > 10
                        ) {
                          cancelLongPress();
                        }
                      }}
                      onPointerUp={cancelLongPress}
                      onPointerCancel={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        cancelLongPress();
                        setReactionMenuMsgId(msg.id);
                      }}
                      className={`select-none rounded-2xl px-3.5 py-2.5 text-sm font-semibold leading-relaxed shadow-xs transition-transform ${
                        isMine
                          ? `bg-sky-600 text-white ${
                              isPressing ? 'scale-[0.97] opacity-90' : ''
                            }`
                          : `liquid-glass text-slate-900 ${
                              isPressing ? 'scale-[0.97] opacity-90' : ''
                            }`
                      }`}
                    >
                      {msg.attachment && (
                        <div className={msg.text ? 'mb-2' : ''}>
                          {msg.attachment.isImage ? (
                            <button
                              type="button"
                              onClick={() => setPreviewImageUrl(msg.attachment!.url)}
                              className="block overflow-hidden rounded-xl"
                            >
                              <img
                                src={msg.attachment.url}
                                alt={msg.attachment.name}
                                className="max-h-56 w-auto rounded-xl object-cover"
                              />
                            </button>
                          ) : (
                            <a
                              href={msg.attachment.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
                                isMine
                                  ? 'bg-white/15 text-white'
                                  : 'bg-slate-900/5 text-slate-900'
                              }`}
                            >
                              <FileText className="h-4 w-4 shrink-0" />
                              <div className="min-w-0">
                                <div className="truncate">{msg.attachment.name}</div>
                                <div className="text-[10px] opacity-75">
                                  {formatBytes(msg.attachment.size)}
                                </div>
                              </div>
                            </a>
                          )}
                        </div>
                      )}

                      {msg.gifUrl && (
                        <div className={msg.text ? 'mb-2' : ''}>
                          <button
                            type="button"
                            onClick={() => setPreviewImageUrl(msg.gifUrl!)}
                            className="block overflow-hidden rounded-xl"
                          >
                            <img
                              src={msg.gifUrl}
                              alt="GIFスタンプ"
                              className="max-h-44 w-auto rounded-xl object-contain"
                            />
                          </button>
                        </div>
                      )}

                      {msg.location ? (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                                isMine ? 'bg-white/15 text-rose-300' : 'bg-rose-500/15 text-rose-600'
                              }`}
                            >
                              <MapPin className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold">いまここ！</div>
                              <div
                                className={`text-[11px] font-semibold ${
                                  isMine ? 'text-white/70' : 'text-slate-500'
                                }`}
                              >
                                {msg.location.lat.toFixed(5)}, {msg.location.lng.toFixed(5)}
                                {typeof msg.location.accuracy === 'number'
                                  ? `（精度 約${msg.location.accuracy}m）`
                                  : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <a
                              href={msg.location.mapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                                isMine
                                  ? 'bg-white text-slate-900'
                                  : 'bg-sky-600 text-white'
                              }`}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              地図で開く
                            </a>
                            <button
                              type="button"
                              onClick={() => void handleCopyLocationUrl(msg.id, msg.location!.mapUrl)}
                              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                                isMine
                                  ? 'bg-white/15 text-white hover:bg-white/25'
                                  : 'bg-slate-900/10 text-slate-700 hover:bg-slate-900/15'
                              }`}
                              aria-label="地図URLをコピー"
                            >
                              {copiedLocId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>コピー済</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>URL</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      ) : (
                        msg.text && (
                          <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                        )
                      )}

                      {msg.expiresAt && (
                        <div
                          className={`mt-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                            isMine ? 'bg-white/15 text-white/85' : 'bg-amber-500/15 text-amber-800'
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          <span>
                            {formatDateLabel(msg.expiresAt)} {formatTimeHm(msg.expiresAt)} に自動消去
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-0.5 pb-0.5">
                      {!isMine && (
                        <button
                          type="button"
                          onClick={() =>
                            setReactionMenuMsgId((prev) =>
                              prev === msg.id ? null : msg.id
                            )
                          }
                          aria-label="リアクションを追加"
                          className="mb-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/75 text-slate-400 shadow-2xs transition hover:bg-white hover:text-slate-700 active:scale-90"
                        >
                          <SmilePlus className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {isRead && (
                        <span className="text-[10px] font-extrabold text-sky-700">
                          既読
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-slate-400">
                        {formatTimeHm(msg.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* クイックリアクション＆（自分のメッセージは）削除バー */}
                  {reactionMenuMsgId === msg.id && (
                    <div
                      ref={reactionMenuRef}
                      className={`mt-1.5 scroll-mb-[calc(5.25rem+max(0.75rem,env(safe-area-inset-bottom)))] rounded-2xl border border-white/90 bg-white/95 p-2 shadow-lg backdrop-blur-xl ${
                        isMine ? 'self-end' : 'self-start'
                      }`}
                    >
                      <div className="grid grid-cols-6 gap-1">
                        {QUICK_REACTIONS.map((emoji) => {
                          const reactors = Array.isArray(msg.reactions?.[emoji])
                            ? msg.reactions![emoji]
                            : [];
                          const active = reactors.includes(currentUid);
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                setReactionMenuMsgId(null);
                                void onToggleReaction(msg, emoji);
                              }}
                              className={`flex h-9 w-9 items-center justify-center rounded-full text-xl leading-none transition hover:scale-110 active:scale-90 ${
                                active ? 'bg-pink-100 ring-1 ring-pink-300' : 'hover:bg-slate-100'
                              }`}
                            >
                              {emoji}
                            </button>
                          );
                        })}
                      </div>
                      <div className="mt-1.5 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-1.5">
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => {
                              setReactionMenuMsgId(null);
                              setDeleteTargetMsg(msg);
                            }}
                            aria-label="メッセージを削除"
                            className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-600 transition hover:bg-rose-100 active:scale-95"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>削除</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReactionMenuMsgId(null)}
                          aria-label="閉じる"
                          className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-200 active:scale-95"
                        >
                          <X className="h-3 w-3" />
                          <span>閉じる</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 付いているリアクション一覧 */}
                  {msg.reactions &&
                    Object.entries(msg.reactions).some(
                      ([, uids]) => Array.isArray(uids) && uids.length > 0
                    ) && (
                      <div
                        className={`mt-1 flex flex-wrap gap-1 ${
                          isMine ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {Object.entries(msg.reactions)
                          .filter(([, uids]) => Array.isArray(uids) && uids.length > 0)
                          .map(([emoji, uids]) => {
                            const reactedByMe = uids.includes(currentUid);
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => void onToggleReaction(msg, emoji)}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold shadow-2xs transition active:scale-90 ${
                                  reactedByMe
                                    ? 'bg-pink-50 text-pink-700 ring-1 ring-pink-300'
                                    : 'bg-white/90 text-slate-700 ring-1 ring-slate-200/80'
                                }`}
                              >
                                <span className="text-sm leading-none">{emoji}</span>
                                {uids.length > 1 && (
                                  <span className="text-[10px]">{uids.length}</span>
                                )}
                              </button>
                            );
                          })}
                      </div>
                    )}
                </div>
              </div>
            );
          })
        )}
        <div
          ref={bottomRef}
          className="scroll-mb-[calc(5.25rem+max(0.75rem,env(safe-area-inset-bottom)))]"
        />
      </div>

      {/* 下部入力バー */}
      <form
        ref={composerRef}
        onSubmit={handleSubmit}
        className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-4xl px-4 sm:px-6"
      >
        {pickerOpen && (
          <div className="liquid-glass mb-2 overflow-hidden rounded-3xl p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex rounded-full bg-slate-900/10 p-0.5">
                <button
                  type="button"
                  onClick={() => setPickerTab('emoji')}
                  className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition ${
                    pickerTab === 'emoji'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  絵文字
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('gif')}
                  className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition ${
                    pickerTab === 'gif'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  GIF
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="ピッカーを閉じる"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/5 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pickerTab === 'emoji' ? (
              <div>
                <div className="mb-2 flex gap-1 overflow-x-auto pb-1">
                  {EMOJI_CATEGORIES.map((cat) => {
                    const active = emojiCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEmojiCategory(cat.id)}
                        className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                          active
                            ? 'bg-sky-600 text-white'
                            : 'bg-white/70 text-slate-700'
                        }`}
                      >
                        <span>{cat.icon}</span>
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="max-h-48 overflow-y-auto pr-0.5">
                  {emojiCategory === 'popular' && recentEmojis.length > 0 && (
                    <div className="mb-2">
                      <div className="mb-1 text-[10px] font-extrabold text-slate-500">
                        最近使った絵文字
                      </div>
                      <div className="grid grid-cols-8 gap-1">
                        {recentEmojis.map((em) => (
                          <button
                            key={`recent-${em}`}
                            type="button"
                            onClick={() => handleInsertEmoji(em)}
                            className="flex h-9 items-center justify-center rounded-xl text-xl transition hover:bg-slate-900/10 active:scale-90"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-8 gap-1">
                    {(
                      EMOJI_CATEGORIES.find((c) => c.id === emojiCategory)?.emojis || []
                    ).map((em) => (
                      <button
                        key={`${emojiCategory}-${em}`}
                        type="button"
                        onClick={() => handleInsertEmoji(em)}
                        className="flex h-9 items-center justify-center rounded-xl text-xl transition hover:bg-slate-900/10 active:scale-90"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/85 px-3 py-1.5">
                  <Search className="h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    value={gifQuery}
                    onChange={(e) => setGifQuery(e.target.value)}
                    placeholder="キーワード検索 または GIFのURLを貼り付け"
                    className="min-w-0 flex-1 bg-transparent text-xs font-bold text-slate-900 outline-none placeholder:text-slate-400"
                  />
                  {gifQuery && (
                    <button
                      type="button"
                      onClick={() => setGifQuery('')}
                      aria-label="検索をクリア"
                    >
                      <X className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  )}
                </div>

                {isCustomGifUrl && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSendGif(gifQuery.trim())}
                    className="w-full rounded-2xl bg-sky-600 px-3 py-2 text-xs font-extrabold text-white transition active:scale-[0.99] disabled:opacity-50"
                  >
                    このURLのGIFを送信する
                  </button>
                )}

                <div className="grid max-h-48 grid-cols-3 gap-1.5 overflow-y-auto pr-0.5">
                  {filteredGifs.map((gif) => (
                    <button
                      key={gif.id}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSendGif(gif.url)}
                      className="overflow-hidden rounded-2xl bg-white/80 p-1 transition hover:ring-2 hover:ring-slate-900/30 active:scale-95 disabled:opacity-50"
                      title={gif.label}
                    >
                      <img
                        src={gif.url}
                        alt={gif.label}
                        className="h-16 w-full rounded-xl object-contain"
                      />
                    </button>
                  ))}
                  {filteredGifs.length === 0 && (
                    <div className="col-span-3 py-4 text-center text-xs font-bold text-slate-500">
                      該当するGIFがありません
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="liquid-glass-bar rounded-3xl p-2">
          {sendError && (
            <div
              role="alert"
              className="mb-1.5 flex items-center justify-between gap-2 rounded-2xl bg-rose-500/12 px-3 py-2 text-xs font-bold text-rose-700"
            >
              <span className="min-w-0 flex-1 break-words">{sendError}</span>
              <button
                type="button"
                onClick={() => setSendError(null)}
                aria-label="エラーを閉じる"
                className="shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {selectedFile && (
            <div className="mb-1.5 space-y-1.5 rounded-2xl bg-slate-900/5 px-3 py-2 text-xs font-bold text-slate-700">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {selectedFilePreviewUrl ? (
                    <img
                      src={selectedFilePreviewUrl}
                      alt={selectedFile.name}
                      className="h-9 w-9 shrink-0 rounded-lg border border-white object-cover shadow-2xs"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate">{selectedFile.name}</div>
                    <div className="text-[10px] font-semibold text-slate-400">
                      {formatBytes(selectedFile.size)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setAttachmentExpirePreset('none');
                    setAttachmentExpireCustom('');
                  }}
                  aria-label="添付を取消"
                  className="shrink-0 rounded-full p-1 hover:bg-slate-900/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {selectedFile.type.startsWith('image/') && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3" />
                      消去日時:
                    </span>
                    {(
                      [
                        { id: 'none', label: 'なし' },
                        { id: '24h', label: '24時間後' },
                        { id: '3d', label: '3日後' },
                        { id: '7d', label: '7日後' },
                        { id: 'custom', label: '日時指定' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAttachmentExpirePreset(opt.id)}
                        className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold transition ${
                          attachmentExpirePreset === opt.id
                            ? 'bg-sky-600 text-white'
                            : 'bg-white/80 text-slate-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {attachmentExpirePreset === 'custom' && (
                    <input
                      type="datetime-local"
                      value={attachmentExpireCustom}
                      onChange={(e) => setAttachmentExpireCustom(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-sky-500"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-end gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="画像・ファイルを添付"
              aria-label="画像・ファイルを添付"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900/5 text-slate-700 active:scale-95"
            >
              <Paperclip className="h-5 w-5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => void handleSendLocation()}
              disabled={sending || sendingLocation}
              title="いまここ（現在地を送信）"
              aria-label="いまここ（現在地を送信）"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 transition active:scale-95 disabled:opacity-50"
            >
              {sendingLocation ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <MapPin className="h-5 w-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setPickerOpen((prev) => !prev)}
              aria-label="絵文字・GIF"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
                pickerOpen
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900/5 text-slate-700'
              }`}
            >
              <Smile className="h-5 w-5" />
            </button>

            <textarea
              ref={textInputRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  composerRef.current?.requestSubmit();
                }
              }}
              placeholder="メッセージを入力..."
              className="max-h-28 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-2 py-2 text-base font-semibold leading-snug text-slate-900 outline-none placeholder:text-slate-400"
            />

            <button
              type="submit"
              disabled={sending || (!text.trim() && !selectedFile)}
              aria-label="送信"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white transition active:scale-95 disabled:opacity-40"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </form>

      {/* 画像拡大モーダル */}
      <FloatingModal
        open={Boolean(previewImageUrl)}
        onClose={() => setPreviewImageUrl(null)}
        title="添付画像"
      >
        {previewImageUrl && (
          <img
            src={previewImageUrl}
            alt="添付画像"
            className="max-h-[65dvh] w-full rounded-2xl bg-slate-100 object-contain"
          />
        )}
      </FloatingModal>

      {/* メッセージ削除確認モーダル */}
      <FloatingModal
        open={Boolean(deleteTargetMsg)}
        onClose={() => {
          if (!deletingMsg) setDeleteTargetMsg(null);
        }}
        title="メッセージを削除"
        variant="center"
      >
        {deleteTargetMsg && (
          <div className="space-y-4">
            <p className="text-sm font-bold leading-relaxed text-slate-700">
              このメッセージを削除しますか？削除すると元に戻せません。
            </p>

            <div className="rounded-2xl bg-slate-900/5 px-3.5 py-2.5 text-xs font-semibold text-slate-600">
              {deleteTargetMsg.text ? (
                <div className="line-clamp-3 whitespace-pre-wrap break-words">
                  {deleteTargetMsg.text}
                </div>
              ) : deleteTargetMsg.gifUrl ? (
                <div>GIFスタンプ</div>
              ) : deleteTargetMsg.attachment ? (
                <div className="truncate">添付: {deleteTargetMsg.attachment.name}</div>
              ) : deleteTargetMsg.location ? (
                <div>📍 いまここ！（現在地）</div>
              ) : (
                <div>メッセージ</div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deletingMsg}
                onClick={() => setDeleteTargetMsg(null)}
                className="rounded-2xl bg-slate-900/10 px-4 py-3 text-sm font-extrabold text-slate-800 transition active:scale-[0.98] disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={deletingMsg}
                onClick={() => void handleConfirmDelete()}
                className="rounded-2xl bg-rose-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-50"
              >
                {deletingMsg ? '削除中...' : '削除する'}
              </button>
            </div>
          </div>
        )}
      </FloatingModal>
    </div>
  );
}
