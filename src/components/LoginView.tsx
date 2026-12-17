import { useState, type FormEvent } from 'react';
import {
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { Fingerprint, LockKeyhole, LogIn } from 'lucide-react';
import { auth } from '../lib/firebase';
import { isPasskeySupported, loginWithPasskey } from '../lib/passkeyClient';

function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'メールアドレスまたはパスワードが正しくありません。';
    case 'auth/invalid-email':
      return 'メールアドレスの形式を確認してください。';
    case 'auth/too-many-requests':
      return 'ログイン試行が集中しています。少し待ってから再度お試しください。';
    case 'auth/unauthorized-domain':
      return 'このドメインは Firebase Authentication の「承認済みドメイン」に未登録です。Firebase コンソールから本番ドメインを追加してください。';
    case 'auth/operation-not-allowed':
      return 'このログイン方法は Firebase 側で有効化されていません。';
    case 'auth/account-exists-with-different-credential':
      return '同じメールアドレスが別のログイン方法で登録されています。';
    case 'auth/popup-closed-by-user':
      return 'Google ログインがキャンセルされました。';
    case 'auth/popup-blocked':
      return 'ポップアップがブロックされました。ブラウザの設定を確認してください。';
    default:
      return code
        ? `ログインに失敗しました（${code}）。設定と通信状況を確認してください。`
        : 'ログインに失敗しました。設定と通信状況を確認してください。';
  }
}

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.14 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.02c-.25-.73-.39-1.52-.39-2.32s.14-1.59.39-2.32V6.24H1.03A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.03 5.46l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.65c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.09 15.3 0 12 0 7.21 0 3.04 2.86 1.03 6.24l4 3.14C6.01 6.84 8.76 4.65 12 4.65Z"
      />
    </svg>
  );
}

export function LoginView() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const passkeySupported = isPasskeySupported();

  const handlePasskeyLogin = async () => {
    if (!auth || submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await loginWithPasskey();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Passkey ログインに失敗しました。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth || submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setErrorMessage(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!auth || submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setErrorMessage(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-dvh w-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-4 py-8">
      <section className="liquid-glass rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <LockKeyhole className="h-7 w-7" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-500">かずひろ＆ゆうアプリ</div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900">ログイン</h1>
          </div>
        </div>

        <p className="mt-4 text-sm font-medium leading-relaxed text-slate-600">
          登録済みのアカウントでログインしてください。認証情報はブラウザに保存されません。
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        {passkeySupported && (
          <div className="mt-5">
            <button
              type="button"
              onClick={handlePasskeyLogin}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-slate-900 px-5 py-4 text-base font-extrabold text-white shadow-lg shadow-slate-900/15 transition active:scale-[0.99] disabled:opacity-50"
            >
              <Fingerprint className="h-6 w-6" />
              {submitting ? '認証中...' : 'Passkey（Face ID / Touch ID）でログイン'}
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-900/10" />
              <span className="text-xs font-bold text-slate-400">またはメール／Google</span>
              <div className="h-px flex-1 bg-slate-900/10" />
            </div>
          </div>
        )}

        <form onSubmit={handleEmailLogin} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-sm font-extrabold text-slate-700"
            >
              メールアドレス
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-2xl border border-slate-200/80 bg-white/85 px-4 py-3.5 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-sm font-extrabold text-slate-700"
            >
              パスワード
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="パスワードを入力"
              className="w-full rounded-2xl border border-slate-200/80 bg-white/85 px-4 py-3.5 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-4 text-base font-extrabold text-white transition active:scale-[0.99] disabled:opacity-50"
          >
            <LogIn className="h-5 w-5" />
            {submitting ? 'ログイン中...' : 'ログイン'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-900/10" />
          <span className="text-xs font-bold text-slate-400">または</span>
          <div className="h-px flex-1 bg-slate-900/10" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={submitting}
          className="liquid-glass-pill flex w-full items-center justify-center gap-2.5 rounded-2xl px-5 py-3.5 text-base font-extrabold text-slate-900 transition active:scale-[0.99] disabled:opacity-50"
        >
          <GoogleIcon />
          Google でログイン
        </button>
      </section>
      </div>
    </div>
  );
}
