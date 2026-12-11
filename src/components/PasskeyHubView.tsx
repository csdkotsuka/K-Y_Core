import { Fingerprint, ShieldCheck } from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';

export function PasskeyHubView() {
  return (
    <div className="space-y-5">
      <section className="liquid-glass rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <Fingerprint className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900">Passkey ログイン</h2>
            <div className="text-sm font-bold text-slate-500">WebAuthn / Face ID 対応予定</div>
          </div>
        </div>
        <p className="mt-4 text-base font-medium leading-relaxed text-slate-700">
          Cloudflare Pages Functions（<code className="rounded bg-slate-900/10 px-1.5 py-0.5 text-sm">/api/auth/passkey-*</code>）と Firebase Custom Token 連携の受け皿を用意済みです。
        </p>
      </section>

      <section className="liquid-glass rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700">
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
