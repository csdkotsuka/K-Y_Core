import { signOut, type User } from 'firebase/auth';
import { Fingerprint, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { auth, isFirebaseConfigured } from '../lib/firebase';

interface PasskeyHubViewProps {
  user: User | null;
}

export function PasskeyHubView({ user }: PasskeyHubViewProps) {
  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  return (
    <div className="space-y-5">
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

          <div className="mt-4 rounded-2xl bg-slate-900/5 px-3.5 py-2.5 text-xs font-semibold text-slate-600">
            <span className="font-bold text-slate-500">UID: </span>
            <code className="break-all select-all">{user.uid}</code>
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
            <div className="text-sm font-bold text-slate-500">WebAuthn / Face ID 対応予定</div>
          </div>
        </div>
        <p className="mt-4 text-base font-medium leading-relaxed text-slate-700">
          Cloudflare Workers（<code className="rounded bg-slate-900/10 px-1.5 py-0.5 text-sm">/api/auth/passkey-*</code>）と Firebase Custom Token 連携の受け皿を用意済みです。
        </p>
      </section>

      <section className="liquid-glass rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Firebase 連携状態</h3>
            <div className="text-sm font-bold text-slate-600">
              {isFirebaseConfigured ? '接続設定済み（ブラウザ非保存）' : '未設定（メモリ内プレビュー中）'}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
