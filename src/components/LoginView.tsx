import { useState, type FormEvent } from 'react';
import {
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { LockKeyhole, LogIn } from 'lucide-react';
import { auth } from '../lib/firebase';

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
    case 'auth/popup-closed-by-user':
      return 'Google ログインがキャンセルされました。';
    case 'auth/popup-blocked':
      return 'ポップアップがブロックされました。ブラウザの設定を確認してください。';
    default:
      return 'ログインに失敗しました。設定と通信状況を確認してください。';
  }
}

export function LoginView() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8">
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

        <form onSubmit={handleEmailLogin} className="mt-5 space-y-4">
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
          Google でログイン
        </button>
      </section>
    </div>
  );
}
