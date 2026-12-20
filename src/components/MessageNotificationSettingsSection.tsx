import { useEffect, useState, type FormEvent } from 'react';
import { Bell } from 'lucide-react';
import { registerPushToken } from '../lib/pushClient';
import type { MessageNotificationSettings } from '../types/message';

interface MessageNotificationSettingsSectionProps {
  currentUid: string;
  notificationSettings: MessageNotificationSettings;
  onSaveNotificationSettings: (next: MessageNotificationSettings) => Promise<void>;
}

export function MessageNotificationSettingsSection({
  currentUid,
  notificationSettings,
  onSaveNotificationSettings,
}: MessageNotificationSettingsSectionProps) {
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

  return (
    <>
      <section className="liquid-glass rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <Bell className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900">メッセージ通知設定</h2>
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
    </>
  );
}
