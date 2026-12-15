import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Clock, ImagePlus } from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import type { CalendarEvent } from '../types/calendar';

type ExpirePreset = 'none' | '24h' | '3d' | '7d' | '30d' | 'custom';

interface AlbumUploadModalProps {
  open: boolean;
  initialDate?: string;
  fixedEvent?: CalendarEvent | null;
  availableEvents?: CalendarEvent[];
  onClose: () => void;
  onUpload: (params: {
    files: File[];
    takenDate: string;
    caption?: string;
    event?: CalendarEvent | null;
    expiresAt?: number;
  }) => Promise<void>;
}

function getTodayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function AlbumUploadModal({
  open,
  initialDate,
  fixedEvent,
  availableEvents = [],
  onClose,
  onUpload,
}: AlbumUploadModalProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [takenDate, setTakenDate] = useState(initialDate || getTodayYmd());
  const [caption, setCaption] = useState('');
  const [selectedEventUid, setSelectedEventUid] = useState('');
  const [expirePreset, setExpirePreset] = useState<ExpirePreset>('none');
  const [expireCustom, setExpireCustom] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFiles([]);
    setPreviews([]);
    setTakenDate(fixedEvent?.date || initialDate || getTodayYmd());
    setCaption('');
    setSelectedEventUid(fixedEvent?.uid || '');
    setExpirePreset('none');
    setExpireCustom('');
    setError(null);
  }, [open, initialDate, fixedEvent]);

  useEffect(() => {
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    previews.forEach((url) => URL.revokeObjectURL(url));
    setFiles(selected);
    setPreviews(selected.map((f) => URL.createObjectURL(f)));
  };

  const resolveExpiresAt = (): number | undefined => {
    const now = Date.now();
    if (expirePreset === '24h') return now + 24 * 60 * 60 * 1000;
    if (expirePreset === '3d') return now + 3 * 24 * 60 * 60 * 1000;
    if (expirePreset === '7d') return now + 7 * 24 * 60 * 60 * 1000;
    if (expirePreset === '30d') return now + 30 * 24 * 60 * 60 * 1000;
    if (expirePreset === 'custom' && expireCustom) {
      const ts = new Date(expireCustom).getTime();
      if (Number.isFinite(ts) && ts > now) return ts;
    }
    return undefined;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (files.length === 0 || uploading) return;
    if (expirePreset === 'custom') {
      const ts = expireCustom ? new Date(expireCustom).getTime() : NaN;
      if (!Number.isFinite(ts) || ts <= Date.now()) {
        setError('消去する日時は現在より後の日時を指定してください。');
        return;
      }
    }
    setError(null);
    setUploading(true);
    try {
      const targetEvent =
        fixedEvent ||
        availableEvents.find((ev) => ev.uid === selectedEventUid) ||
        null;
      await onUpload({
        files,
        takenDate,
        caption: caption.trim() || undefined,
        event: targetEvent,
        expiresAt: resolveExpiresAt(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'アップロードに失敗しました。');
    } finally {
      setUploading(false);
    }
  };

  return (
    <FloatingModal open={open} onClose={onClose} title="写真を追加">
      <form onSubmit={handleSubmit} className="space-y-4">
        {fixedEvent && (
          <div className="rounded-2xl bg-sky-500/10 px-3.5 py-2.5 text-xs font-extrabold text-sky-900">
            連携イベント: {fixedEvent.title}（{fixedEvent.date.replace(/-/g, '/')}）
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700">
            {error}
          </div>
        )}

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-900/5 px-4 py-6 text-center transition hover:bg-slate-900/10">
          <ImagePlus className="h-8 w-8 text-slate-600" />
          <span className="text-sm font-extrabold text-slate-700">
            {files.length > 0
              ? `${files.length}枚の写真を選択中（タップで変更）`
              : '写真を選ぶ（複数選択できます）'}
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {previews.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {previews.map((src, idx) => (
              <img
                key={src}
                src={src}
                alt={`選択画像 ${idx + 1}`}
                className="aspect-square w-full rounded-xl object-cover"
              />
            ))}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
            日付
          </label>
          <input
            type="date"
            required
            value={takenDate}
            onChange={(e) => setTakenDate(e.target.value)}
            className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {!fixedEvent && availableEvents.length > 0 && (
          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
              カレンダーの予定に紐づける（任意）
            </label>
            <select
              value={selectedEventUid}
              onChange={(e) => {
                const uid = e.target.value;
                setSelectedEventUid(uid);
                const ev = availableEvents.find((item) => item.uid === uid);
                if (ev?.date) {
                  setTakenDate(ev.date);
                }
              }}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
            >
              <option value="">紐づけない</option>
              {availableEvents.map((ev) => (
                <option key={`${ev.uid}-${ev.date}`} value={ev.uid}>
                  {ev.date.replace(/-/g, '/')} - {ev.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
            メモ（任意）
          </label>
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="例：ランチ、旅行の思い出"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-extrabold text-slate-700">
            <Clock className="h-4 w-4 text-slate-500" />
            <span>自動で消去する日時（任意）</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'none', label: '設定しない' },
                { id: '24h', label: '24時間後' },
                { id: '3d', label: '3日後' },
                { id: '7d', label: '7日後' },
                { id: '30d', label: '30日後' },
                { id: 'custom', label: '日時を指定' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setExpirePreset(opt.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                  expirePreset === opt.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-900/5 text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {expirePreset === 'custom' && (
            <input
              type="datetime-local"
              value={expireCustom}
              onChange={(e) => setExpireCustom(e.target.value)}
              className="mt-2 w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
            />
          )}
        </div>

        <button
          type="submit"
          disabled={files.length === 0 || uploading}
          className="w-full rounded-2xl bg-slate-900 px-5 py-4 text-base font-extrabold text-white transition active:scale-[0.99] disabled:opacity-50"
        >
          {uploading ? '圧縮して保存中...' : 'アルバムに保存する'}
        </button>
      </form>
    </FloatingModal>
  );
}
