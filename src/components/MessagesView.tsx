import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Bell,
  FileText,
  Paperclip,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import type { MessagesTab } from './MessagesBottomNav';
import { registerPushToken } from '../lib/pushClient';
import type { ChatMessage, MessageNotificationSettings } from '../types/message';

interface MessagesViewProps {
  tab: MessagesTab;
  currentUid: string;
  messages: ChatMessage[];
  notificationSettings: MessageNotificationSettings;
  onSendMessage: (text: string, file?: File | null) => Promise<void>;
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
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    e.target.value = '';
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
        onSubmit={handleSubmit}
        className="fixed inset-x-0 bottom-24 z-30 mx-auto max-w-md px-4"
      >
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

            <input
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
