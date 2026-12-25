import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode } from 'lucide-react';

type TargetPath = '/' | '/meals' | '/messages';

const PATH_OPTIONS: Array<{ path: TargetPath; label: string }> = [
  { path: '/', label: 'ホーム' },
  { path: '/meals', label: '食事・カロリー' },
  { path: '/messages', label: 'メッセージ' },
];

export function AppQrCodeSection() {
  const [targetPath, setTargetPath] = useState<TargetPath>('/');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const targetUrl = origin ? `${origin}${targetPath === '/' ? '' : targetPath}` : '';

  useEffect(() => {
    if (!targetUrl) return;
    let cancelled = false;
    void QRCode.toDataURL(targetUrl, {
      width: 512,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }).then((url) => {
      if (!cancelled) {
        setQrDataUrl(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [targetUrl]);

  const handleCopy = async () => {
    if (!targetUrl) return;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download =
      targetPath === '/' ? 'ky-core-app-qr.png' : `ky-core-${targetPath.slice(1)}-qr.png`;
    link.click();
  };

  return (
    <section className="liquid-glass rounded-3xl p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600">
          <QrCode className="h-6 w-6" />
        </div>
        <div>
          <h3 className="text-lg font-extrabold text-slate-900">
            アプリURLのQRコード
          </h3>
          <p className="text-xs font-bold text-slate-500">
            スマホで読み取ってホーム画面に追加できます
          </p>
        </div>
      </div>

      {/* 対象ページ切替 */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-900/5 p-1">
        {PATH_OPTIONS.map((opt) => (
          <button
            key={opt.path}
            type="button"
            onClick={() => setTargetPath(opt.path)}
            className={`rounded-xl py-2 text-xs font-extrabold transition ${
              targetPath === opt.path
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* QRコード表示 */}
      {qrDataUrl && (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-5 shadow-xs">
          <img
            src={qrDataUrl}
            alt={`${targetUrl} のQRコード`}
            className="h-48 w-48 rounded-xl"
          />
          <div className="max-w-full break-all text-center text-xs font-bold text-slate-500">
            {targetUrl}
          </div>
        </div>
      )}

      {/* コピー・保存 */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-extrabold text-slate-800 transition active:scale-[0.98]"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              コピー済み
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              URLをコピー
            </>
          )}
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={!qrDataUrl}
          className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-sky-600 px-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          画像を保存
        </button>
      </div>
    </section>
  );
}
