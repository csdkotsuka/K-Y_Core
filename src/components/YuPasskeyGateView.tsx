import { useEffect, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import { Fingerprint, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  isPasskeySupported,
  listPasskeys,
  loginWithPasskey,
  registerPasskey,
} from '../lib/passkeyClient';

interface YuPasskeyGateViewProps {
  user: User;
  onVerified: () => void;
}

/**
 * ゆうアカウントでログインした際に必ず表示する Passkey 認証ゲート
 */
export function YuPasskeyGateView({ user, onVerified }: YuPasskeyGateViewProps) {
  const [checking, setChecking] = useState(true);
  const [hasPasskey, setHasPasskey] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const passkeySupported = isPasskeySupported();

  useEffect(() => {
    let active = true;
    setChecking(true);
    void listPasskeys(user)
      .then((items) => {
        if (!active) return;
        setHasPasskey(items.length > 0);
      })
      .catch(() => {
        if (!active) return;
        setHasPasskey(true);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleVerifyPasskey = async () => {
    if (busy) return;
    setErrorMessage(null);
    setBusy(true);
    try {
      await loginWithPasskey();
      onVerified();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Passkey 認証に失敗しました。'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterAndEnter = async () => {
    if (busy) return;
    setErrorMessage(null);
    setBusy(true);
    try {
      await registerPasskey(user, 'ゆうの端末');
      onVerified();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Passkey 登録に失敗しました。'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  return (
    <div className="h-dvh w-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-4 py-8">
        <section className="liquid-glass rounded-3xl p-6 sm:p-8">
          <div className="flex items-center gap-3.5">
            <img
              src="/avatar-yu.png"
              alt="ゆう"
              className="h-14 w-14 shrink-0 rounded-full border-2 border-white bg-white object-cover shadow"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-600">
                <ShieldCheck className="h-4 w-4" />
                <span>本人確認が必要です</span>
              </div>
              <h1 className="mt-0.5 text-xl font-black text-slate-900">
                ゆうさんの Passkey 認証
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm font-bold leading-relaxed text-slate-600">
            ゆうさんのアカウントは、セキュリティのためログイン時に毎回パスキー（Face ID / Touch ID）認証が必要です。
          </p>

          {!passkeySupported ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-bold text-amber-800">
              このブラウザは Passkey に対応していません。Safari 等の対応ブラウザから開いてください。
            </div>
          ) : checking ? (
            <div className="mt-6 flex items-center justify-center gap-2 py-4 text-sm font-bold text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Passkey 状態を確認しています...</span>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {hasPasskey ? (
                <button
                  type="button"
                  onClick={() => void handleVerifyPasskey()}
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-slate-900 px-5 py-4 text-base font-extrabold text-white shadow-lg transition active:scale-[0.99] disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Fingerprint className="h-5 w-5" />
                  )}
                  <span>{busy ? '認証中...' : 'Passkey で認証して進む'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleRegisterAndEnter()}
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-slate-900 px-5 py-4 text-base font-extrabold text-white shadow-lg transition active:scale-[0.99] disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Fingerprint className="h-5 w-5" />
                  )}
                  <span>
                    {busy ? '登録中...' : 'この端末に Passkey を登録して進む'}
                  </span>
                </button>
              )}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900/5 px-4 py-3 text-sm font-extrabold text-slate-700 transition active:scale-[0.99]"
          >
            <LogOut className="h-4 w-4" />
            <span>ログアウト</span>
          </button>
        </section>
      </div>
    </div>
  );
}
