import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Loader2, Sparkles, Upload } from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { fileToBase64, scanReceiptWithAi } from '../lib/receiptApi';
import { OWNER_LABELS, SOURCE_LABELS } from '../lib/defaults';
import type {
  AccountingSettings,
  OwnerType,
  PaymentSource,
  TransactionRecord,
  TransactionType,
} from '../types/accounting';

interface ScanModalProps {
  open: boolean;
  initialRecord?: TransactionRecord | null;
  onClose: () => void;
  settings: AccountingSettings;
  onSave: (record: TransactionRecord, receiptFile?: File) => Promise<void>;
  onUpdate?: (record: TransactionRecord, receiptFile?: File) => Promise<void>;
}

export function ScanModal({
  open,
  initialRecord,
  onClose,
  settings,
  onSave,
  onUpdate,
}: ScanModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | undefined>(undefined);

  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [type, setType] = useState<TransactionType>('income');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [taxRate, setTaxRate] = useState<number>(
    settings.taxRates.find((t) => t.isDefault)?.rate ?? 10
  );
  const [isQualifiedInvoice, setIsQualifiedInvoice] = useState(true);
  const [categoryId, setCategoryId] = useState(
    settings.categories.find((c) => c.type === 'income')?.id ?? ''
  );
  const [owner, setOwner] = useState<OwnerType>('shared');
  const [paymentSource, setPaymentSource] = useState<PaymentSource>('shared_pool');
  const [memo, setMemo] = useState('');
  const [aiConfidence, setAiConfidence] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setReceiptFile(undefined);
    if (initialRecord) {
      setPreviewUrl(initialRecord.receiptUrl || null);
      setDate(initialRecord.date);
      setType(initialRecord.type);
      setTitle(initialRecord.title);
      setAmount(String(initialRecord.amount));
      setTaxRate(initialRecord.taxRate);
      setIsQualifiedInvoice(initialRecord.isQualifiedInvoice);
      setCategoryId(initialRecord.categoryId);
      setOwner(initialRecord.owner);
      setPaymentSource(initialRecord.paymentSource);
      setMemo(initialRecord.memo || '');
      setAiConfidence(initialRecord.aiConfidence);
    } else {
      setPreviewUrl(null);
      setDate(new Date().toISOString().slice(0, 10));
      setType('income');
      setTitle('');
      setAmount('');
      setTaxRate(settings.taxRates.find((t) => t.isDefault)?.rate ?? 10);
      setIsQualifiedInvoice(true);
      setCategoryId(settings.categories.find((c) => c.type === 'income')?.id ?? '');
      setOwner('shared');
      setPaymentSource('shared_pool');
      setMemo('');
      setAiConfidence(undefined);
    }
  }, [open, initialRecord, settings]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setReceiptFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setScanning(true);

    try {
      const { base64, mimeType } = await fileToBase64(file);
      const result = await scanReceiptWithAi({
        imageBase64: base64,
        mimeType,
        categories: settings.categories,
        taxRates: settings.taxRates,
      });

      setDate(result.date || today);
      setType(result.type || 'income');
      setTitle(result.title || '');
      setAmount(result.amount ? String(result.amount) : '');
      setTaxRate(typeof result.taxRate === 'number' ? result.taxRate : 10);
      setIsQualifiedInvoice(Boolean(result.isQualifiedInvoice));
      if (result.categoryId) setCategoryId(result.categoryId);
      if (result.ownerSuggestion) setOwner(result.ownerSuggestion);
      if (result.memo) setMemo(result.memo);
      setAiConfidence(result.confidence);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message}（手動で入力して保存できます）`
          : 'AI解析に失敗しました。手動で入力できます。'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleSubmit = async () => {
    const numericAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorMsg('内容と金額を入力してください');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const now = Date.now();
      if (initialRecord && onUpdate) {
        const updatedRecord: TransactionRecord = {
          ...initialRecord,
          date,
          type,
          title: title.trim(),
          amount: Math.round(numericAmount),
          taxRate,
          isQualifiedInvoice,
          categoryId,
          owner,
          paymentSource,
          memo: memo.trim() || undefined,
          updatedAt: now,
        };
        await onUpdate(updatedRecord, receiptFile);
      } else {
        const record: TransactionRecord = {
          id: `tx_${now}_${Math.random().toString(36).slice(2, 7)}`,
          date,
          type,
          title: title.trim(),
          amount: Math.round(numericAmount),
          taxRate,
          isQualifiedInvoice,
          categoryId,
          owner,
          paymentSource,
          ...(memo.trim() ? { memo: memo.trim() } : {}),
          status: aiConfidence !== undefined ? 'pending' : 'confirmed',
          ...(aiConfidence !== undefined ? { aiConfidence } : {}),
          createdBy: owner === 'yu' ? 'yu' : 'kazuhiro',
          createdAt: now,
          updatedAt: now,
        };
        await onSave(record, receiptFile);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '保存に失敗しました');
    } finally {
      setSaving(false);
    }
  };

  const filteredCategories = settings.categories.filter((c) => c.type === type);

  return (
    <FloatingModal
      open={open}
      onClose={onClose}
      title={initialRecord ? '明細を編集' : 'レシート登録'}
      variant="sheet"
    >
      <div className="space-y-5">
        {/* カメラ / ファイル選択 */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void handleFileChange(e.target.files?.[0])}
        />

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={scanning}
            className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 text-base font-bold text-white active:scale-95 disabled:opacity-60"
          >
            {scanning ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <Camera className="h-6 w-6" />
            )}
            {scanning ? 'AI読取中...' : '撮影・選択'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (fileInputRef.current) {
                fileInputRef.current.removeAttribute('capture');
                fileInputRef.current.click();
                fileInputRef.current.setAttribute('capture', 'environment');
              }
            }}
            disabled={scanning}
            className="flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-slate-900/10 px-4 text-base font-bold text-slate-800 active:scale-95"
          >
            <Upload className="h-5 w-5" />
            画像を選ぶ
          </button>
        </div>

        {previewUrl && (
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white/60 p-2">
            <img
              src={previewUrl}
              alt="レシートプレビュー"
              className="mx-auto max-h-44 rounded-xl object-contain"
            />
            {aiConfidence !== undefined && (
              <div className="mt-2 flex items-center justify-center gap-1.5 text-sm font-bold text-indigo-700">
                <Sparkles className="h-4 w-4" />
                AI自動仕訳済み（信頼度 {Math.round(aiConfidence * 100)}%）
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl bg-rose-500/10 p-3.5 text-sm font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* 収入 / 支出 トグル */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-900/5 p-1.5">
          {(['income', 'expense'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                const firstCat = settings.categories.find((c) => c.type === t);
                if (firstCat) setCategoryId(firstCat.id);
              }}
              className={`min-h-[48px] rounded-xl text-base font-extrabold transition ${
                type === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              {t === 'expense' ? '支出' : '収入'}
            </button>
          ))}
        </div>

        {/* 金額・日付 */}
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="mb-1.5 block text-sm font-bold text-slate-600">金額（税込）</label>
            <input
              type="number"
              inputMode="numeric"
              placeholder="1500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-w-0 rounded-2xl border border-slate-200 bg-white/80 px-4 py-3.5 text-xl font-extrabold text-slate-900 outline-none focus:border-slate-900"
            />
          </div>
          <div className="min-w-0">
            <label className="mb-1.5 block text-sm font-bold text-slate-600">日付</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white/80 px-3 py-3.5 text-base font-bold text-slate-900 outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {/* 内容 */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-600">内容・取引先</label>
          <input
            type="text"
            placeholder="例: スターバックス / 案件報酬"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white/80 px-4 py-3.5 text-lg font-bold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {/* カテゴリ & 税率 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-slate-600">区分</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 bg-white/80 px-3 py-3.5 text-base font-bold text-slate-900 outline-none"
            >
              {filteredCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-slate-600">税率</label>
            <select
              value={taxRate}
              onChange={(e) => setTaxRate(Number(e.target.value))}
              className="w-full rounded-2xl border border-slate-200 bg-white/80 px-3 py-3.5 text-base font-bold text-slate-900 outline-none"
            >
              {settings.taxRates.map((t) => (
                <option key={t.id} value={t.rate}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 帰属 & 資金元 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-slate-600">帰属</label>
            <select
              value={owner}
              onChange={(e) => setOwner(e.target.value as OwnerType)}
              className="w-full rounded-2xl border border-slate-200 bg-white/80 px-3 py-3.5 text-base font-bold text-slate-900 outline-none"
            >
              {(['shared', 'kazuhiro', 'yu'] as const).map((o) => (
                <option key={o} value={o}>
                  {OWNER_LABELS[o]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-slate-600">資金元</label>
            <select
              value={paymentSource}
              onChange={(e) => setPaymentSource(e.target.value as PaymentSource)}
              className="w-full rounded-2xl border border-slate-200 bg-white/80 px-3 py-3.5 text-base font-bold text-slate-900 outline-none"
            >
              {(['shared_pool', 'kazuhiro', 'yu'] as const).map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* インボイス対応 */}
        <label className="flex min-h-[48px] cursor-pointer items-center justify-between rounded-2xl bg-slate-900/5 px-4 py-3">
          <span className="text-base font-bold text-slate-800">適格請求書（インボイス）</span>
          <input
            type="checkbox"
            checked={isQualifiedInvoice}
            onChange={(e) => setIsQualifiedInvoice(e.target.checked)}
            className="h-6 w-6 accent-slate-900"
          />
        </label>

        {/* 備考欄 */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-600">備考（任意）</label>
          <textarea
            rows={2}
            placeholder="例: 打ち合わせ費用 / 参加者名など"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {errorMsg && (
          <div className="rounded-2xl bg-rose-500/10 p-3.5 text-sm font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* 保存ボタン */}
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={saving}
          className="flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-lg font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-6 w-6 animate-spin" /> : <Check className="h-6 w-6" />}
          {saving ? '保存中...' : initialRecord ? '変更を保存する' : '保存する'}
        </button>
      </div>
    </FloatingModal>
  );
}
