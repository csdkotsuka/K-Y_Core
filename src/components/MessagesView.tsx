import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Bell,
  FileText,
  Paperclip,
  Search,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import type { MessagesTab } from './MessagesBottomNav';
import { EMOJI_CATEGORIES, REACTION_GIFS } from '../lib/emojiCatalog';
import { registerPushToken } from '../lib/pushClient';
import type { ChatMessage, MessageNotificationSettings } from '../types/message';

interface MessagesViewProps {
  tab: MessagesTab;
  currentUid: string;
  messages: ChatMessage[];
  notificationSettings: MessageNotificationSettings;
  onSendMessage: (text: string, file?: File | null, gifUrl?: string) => Promise<void>;
  onDeleteMessage: (msg: ChatMessage) => Promise<void>;
  onSaveNotificationSettings: (next: MessageNotificationSettings) => Promise<void>;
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
  tab,
  currentUid,
  messages,
  notificationSettings,
  onSendMessage,
  onDeleteMessage,
  onSaveNotificationSettings,
}: MessagesViewProps) {
  const [text, setText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'emoji' | 'gif'>('emoji');
  const [emojiCategory, setEmojiCategory] = useState<string>('popular');
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);
  const [gifQuery, setGifQuery] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const composerRef = useRef<HTMLFormElement | null>(null);

  const [enabled, setEnabled] = useState(notificationSettings.enabled);
  const [startTime, setStartTime] = useState(notificationSettings.startTime);
  const [endTime, setEndTime] = useState(notificationSettings.endTime);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);
  const [permState, setPermState] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  useEffect(() => {
    setEnabled(notificationSettings.enabled);
    setStartTime(notificationSettings.startTime);
    setEndTime(notificationSettings.endTime);
  }, [notificationSettings]);

  useEffect(() => {
    if (tab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, tab]);

  useEffect(() => {
    if (!pickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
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
    e.target.value = '';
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if ((!text.trim() && !selectedFile) || sending) return;
    setSendError(null);
    setSending(true);
    try {
      await onSendMessage(text, selectedFile);
      setText('');
      setSelectedFile(null);
      setPickerOpen(false);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : '送信に失敗しました。');
    } finally {
      setSending(false);
    }
  };

  const handleRequestPermission = async () => {
    setSettingsSavedMsg(null);
    const result = await registerPushToken(currentUid, true);
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermState(Notification.permission);
    }
    if (result.ok) {
      setSettingsSavedMsg('この端末へのプッシュ通知を有効にしました。');
    } else if (result.reason) {
      setSettingsSavedMsg(result.reason);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    setSettingsSavedMsg(null);
    try {
      await onSaveNotificationSettings({
        ...notificationSettings,
        enabled,
        startTime,
        endTime,
        updatedAt: Date.now(),
      });
      if (permState === 'granted') {
        await registerPushToken(currentUid, false);
      }
      setSettingsSavedMsg('通知設定を保存しました。');
    } finally {
      setSavingSettings(false);
    }
  };

  if (tab === 'settings') {
    return (
      <div className="space-y-4">
        <section className="liquid-glass rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
              <Bell className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900">通知の時間設定</h2>
              <div className="text-xs font-bold text-slate-500">
                メッセージ通知を受け取る時間帯を設定します
              </div>
            </div>
          </div>

          {settingsSavedMsg && (
            <div className="mt-4 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-800">
              {settingsSavedMsg}
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="mt-5 space-y-4">
            <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-white/75 px-4 py-3.5">
              <span className="text-base font-extrabold text-slate-900">
                メッセージ通知を有効にする
              </span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-5 w-5 accent-slate-900"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="mb-1.5 block text-xs font-extrabold text-slate-600">
                  通知開始時刻
                </label>
                <input
                  type="time"
                  value={startTime}
                  disabled={!enabled}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-3 py-3 text-base font-bold text-slate-900 outline-none focus:border-slate-900 disabled:opacity-50"
                />
              </div>
              <div className="min-w-0">
                <label className="mb-1.5 block text-xs font-extrabold text-slate-600">
                  通知終了時刻
                </label>
                <input
                  type="time"
                  value={endTime}
                  disabled={!enabled}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-3 py-3 text-base font-bold text-slate-900 outline-none focus:border-slate-900 disabled:opacity-50"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full rounded-2xl bg-slate-900 px-5 py-4 text-base font-extrabold text-white transition active:scale-[0.99] disabled:opacity-50"
            >
              {savingSettings ? '保存中...' : '通知設定を保存'}
            </button>
          </form>
        </section>

        <section className="liquid-glass rounded-3xl p-5 space-y-3">
          <div className="text-sm font-extrabold text-slate-900">
            端末の通知許可状態:{' '}
            <span className="text-sky-700">
              {permState === 'granted'
                ? '許可済み'
                : permState === 'denied'
                  ? 'ブロック中（ブラウザ設定から変更）'
                  : permState === 'unsupported'
                    ? 'このブラウザは未対応'
                    : '未許可'}
            </span>
          </div>
          {(permState === 'default' || permState === 'granted') && (
            <button
              type="button"
              onClick={handleRequestPermission}
              className="w-full rounded-2xl bg-sky-500/15 px-4 py-3 text-sm font-extrabold text-sky-900 transition active:scale-[0.99]"
            >
              {permState === 'granted'
                ? 'この端末のプッシュ通知を再登録する'
                : 'プッシュ通知を許可する'}
            </button>
          )}
          <p className="text-xs font-semibold leading-relaxed text-slate-500">
            ※ iPhone でアプリを閉じていても通知を受け取るには、Safari の共有ボタン →「ホーム画面に追加」から開いたアプリ上で「プッシュ通知を許可する」を押してください。
          </p>
        </section>
      </div>
    );
  }

  let lastDateLabel = '';

  return (
    <div className="flex flex-col pb-24">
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
                      {msg.senderName}
                    </span>
                  )}

                  <div
                    className={`flex max-w-[82%] items-end gap-1.5 ${
                      isMine ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-sm font-semibold leading-relaxed shadow-xs ${
                        isMine
                          ? 'bg-slate-900 text-white'
                          : 'liquid-glass text-slate-900'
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

                      {msg.text && (
                        <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-center gap-1 pb-0.5">
                      {isMine && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage(msg)}
                          aria-label="メッセージを削除"
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <span className="text-[10px] font-bold text-slate-400">
                        {formatTimeHm(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* 下部入力バー（ボトムナビの上） */}
      <form
        ref={composerRef}
        onSubmit={handleSubmit}
        className="fixed inset-x-0 bottom-24 z-30 mx-auto max-w-md px-4"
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
                      ? 'bg-slate-900 text-white shadow-xs'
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
                      ? 'bg-slate-900 text-white shadow-xs'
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
                            ? 'bg-slate-900 text-white'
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
                    className="w-full rounded-2xl bg-slate-900 px-3 py-2 text-xs font-extrabold text-white transition active:scale-[0.99] disabled:opacity-50"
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
          {selectedFile && (
            <div className="mb-1.5 flex items-center justify-between gap-2 rounded-2xl bg-slate-900/5 px-3 py-1.5 text-xs font-bold text-slate-700">
              <span className="truncate">添付: {selectedFile.name}</span>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                aria-label="添付を取消"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="ファイルを添付"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900/5 text-slate-700 active:scale-95"
            >
              <Paperclip className="h-5 w-5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => setPickerOpen((prev) => !prev)}
              aria-label="絵文字・GIF"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
                pickerOpen
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-900/5 text-slate-700'
              }`}
            >
              <Smile className="h-5 w-5" />
            </button>

            <input
              ref={textInputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="メッセージを入力..."
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base font-semibold text-slate-900 outline-none placeholder:text-slate-400"
            />

            <button
              type="submit"
              disabled={sending || (!text.trim() && !selectedFile)}
              aria-label="送信"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition active:scale-95 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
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
    </div>
  );
}
