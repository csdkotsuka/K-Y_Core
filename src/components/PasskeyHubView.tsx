import { useCallback, useEffect, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import {
  Fingerprint,
  LogOut,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import {
  deletePasskey,
  isPasskeySupported,
  listPasskeys,
  registerPasskey,
  type PasskeySummary,
} from '../lib/passkeyClient';
import type { UserAvatarRole } from '../lib/userProfileService';

interface PasskeyHubViewProps {
  user: User | null;
  avatarRole: UserAvatarRole;
  companionEnabled: boolean;
  onToggleCompanion: (enabled: boolean) => void;
}

export function PasskeyHubView({
  user,
  avatarRole,
  companionEnabled,
  onToggleCompanion,
}: PasskeyHubViewProps) {
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [updatingApp, setUpdatingApp] = useState(false);
  const [labelInput, setLabelInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passkeySupported = isPasskeySupported();

  const refreshList = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    try {
      const items = await listPasskeys(user);
      setPasskeys(items);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : '登録済み Passkey の取得に失敗しました。'
      );
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  useEffect(() => {
    if (isFirebaseConfigured && user) {
      void refreshList();
    }
  }, [user, refreshList]);

  const handleRegister = async () => {
    if (!user || registering) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setRegistering(true);
    try {
      const created = await registerPasskey(user, labelInput.trim() || undefined);
      setPasskeys((prev) => [...prev, created]);
      setLabelInput('');
      setStatusMessage('Passkey登録完了');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Passkey の登録に失敗しました。');
    } finally {
      setRegistering(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await deletePasskey(user, id);
      setPasskeys((prev) => prev.filter((item) => item.id !== id));
      setStatusMessage('Passkey を削除しました。');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '削除に失敗しました。');
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const handleRefreshApp = async () => {
    if (updatingApp) return;
    setUpdatingApp(true);
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((reg) => reg.update().catch(() => undefined)));
      }
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map((name) => caches.delete(name)));
      }
    } catch {
      // キャッシュ削除に失敗してもリロードを実行する
    }
    window.location.reload();
  };

  const companionTitle =
    avatarRole === 'yu' ? 'もちくん（ネコ）の表示' : 'ゆう背景写真の表示';
  const companionSubtitle =
    avatarRole === 'yu'
      ? '画面内を動き回るもちくんを表示します'
      : '背景にゆう＆ツーショット写真を表示します';

  return (
    <div className="space-y-5">
      <section className="liquid-glass rounded-3xl p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pink-500/15 text-pink-600">
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-extrabold text-slate-900">{companionTitle}</h3>
              <div className="text-xs font-bold text-slate-500">{companionSubtitle}</div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={companionEnabled}
            aria-label={companionTitle}
            onClick={() => onToggleCompanion(!companionEnabled)}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
              companionEnabled ? 'bg-slate-900' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                companionEnabled ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      <section className="liquid-glass rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700">
            <RefreshCw className={`h-6 w-6 ${updatingApp ? 'animate-spin' : ''}`} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-extrabold text-slate-900">アプリの更新</h3>
            <div className="text-xs font-bold text-slate-500">
              最新バージョンを再読み込みします
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleRefreshApp()}
          disabled={updatingApp}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3.5 text-base font-extrabold text-white transition active:scale-[0.99] disabled:opacity-50"
        >
          <RefreshCw className={`h-5 w-5 ${updatingApp ? 'animate-spin' : ''}`} />
          {updatingApp ? '更新中...' : 'アプリを最新に更新する'}
        </button>
      </section>

      {isFirebaseConfigured && user && (
        <section className="liquid-glass rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-700">
              <UserCheck className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-extrabold text-slate-900">ログイン中のアカウント</h3>
              <div className="truncate text-sm font-bold text-slate-600">
                {user.email || user.displayName || '認証済みユーザー'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900/10 px-4 py-3 text-base font-extrabold text-slate-900 transition active:scale-[0.99]"
          >
            <LogOut className="h-5 w-5" />
            ログアウト
          </button>
        </section>
      )}

      <section className="liquid-glass rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <Fingerprint className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900">Passkey ログイン</h2>
            {!passkeySupported && (
              <div className="text-sm font-bold text-slate-500">このブラウザは未対応です</div>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="mt-4 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-800">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        {isFirebaseConfigured && user && passkeySupported && (
          <div className="mt-5 space-y-3">
            <input
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder="端末名（例：かずひろ iPhone）※省略可"
              className="w-full rounded-2xl border border-slate-200/80 bg-white/85 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
            />
            <button
              type="button"
              onClick={handleRegister}
              disabled={registering}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-4 text-base font-extrabold text-white transition active:scale-[0.99] disabled:opacity-50"
            >
              <Plus className="h-5 w-5" />
              {registering ? '登録中...' : 'この端末に Passkey を登録する'}
            </button>

            <div className="pt-2">
              <div className="mb-2 text-xs font-extrabold text-slate-500">
                登録済みの Passkey（{loadingList ? '読み込み中...' : `${passkeys.length}件`}）
              </div>
              {passkeys.length === 0 && !loadingList ? (
                <div className="rounded-2xl bg-slate-900/5 px-4 py-3 text-sm font-semibold text-slate-500">
                  まだ Passkey が登録されていません。
                </div>
              ) : (
                <ul className="space-y-2">
                  {passkeys.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-white/75 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold text-slate-900">
                          {item.label}
                        </div>
                        <div className="text-xs font-semibold text-slate-500">
                          登録日: {new Date(item.createdAt).toLocaleDateString('ja-JP')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label={`${item.label} を削除`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
