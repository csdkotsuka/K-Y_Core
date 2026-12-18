import { useMemo, useState } from 'react';
import { Calendar, Clock, Images, Trash2 } from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import type { AlbumFilter } from './AlbumBottomNav';
import { sortAlbumPhotos } from '../lib/albumService';
import type { PhotoItem } from '../types/album';

interface AlbumViewProps {
  photos: PhotoItem[];
  filter: AlbumFilter;
  onUpdateCaption: (id: string, caption?: string) => Promise<void>;
  onUpdateExpiresAt: (id: string, expiresAt?: number) => Promise<void>;
  onDeletePhoto: (item: PhotoItem) => Promise<void>;
  onOpenUpload: () => void;
}

function formatShortDateTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

function toDatetimeLocalValue(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AlbumView({
  photos,
  filter,
  onUpdateCaption,
  onUpdateExpiresAt,
  onDeletePhoto,
  onOpenUpload,
}: AlbumViewProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem | null>(null);
  const [captionDraft, setCaptionDraft] = useState('');
  const [expiresDraft, setExpiresDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingExpires, setSavingExpires] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const filteredPhotos = useMemo(() => {
    const base =
      filter === 'with_event'
        ? photos.filter((p) => Boolean(p.eventUid))
        : photos;
    return sortAlbumPhotos(base);
  }, [photos, filter]);

  const openDetail = (item: PhotoItem) => {
    setConfirmDeleteOpen(false);
    setSelectedPhoto(item);
    setCaptionDraft(item.caption || '');
    setExpiresDraft(toDatetimeLocalValue(item.expiresAt));
  };

  const handleSaveCaption = async () => {
    if (!selectedPhoto || saving) return;
    setSaving(true);
    try {
      const nextCap = captionDraft.trim() || undefined;
      await onUpdateCaption(selectedPhoto.id, nextCap);
      setSelectedPhoto((prev) => (prev ? { ...prev, caption: nextCap } : null));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExpiresAt = async (nextExpiresAt?: number) => {
    if (!selectedPhoto || savingExpires) return;
    setSavingExpires(true);
    try {
      await onUpdateExpiresAt(selectedPhoto.id, nextExpiresAt);
      setSelectedPhoto((prev) =>
        prev ? { ...prev, expiresAt: nextExpiresAt } : null
      );
      setExpiresDraft(toDatetimeLocalValue(nextExpiresAt));
    } finally {
      setSavingExpires(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedPhoto || deleting) return;
    setDeleting(true);
    try {
      await onDeletePhoto(selectedPhoto);
      setSelectedPhoto(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {filteredPhotos.length === 0 ? (
        <section className="liquid-glass rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900/10 text-slate-600">
            <Images className="h-7 w-7" />
          </div>
          <div className="mt-3 text-base font-extrabold text-slate-900">
            まだ写真がありません
          </div>
          <p className="mt-1 text-sm font-semibold text-slate-500">
            下の「写真追加」またはカレンダーの予定から追加できます
          </p>
          <button
            type="button"
            onClick={onOpenUpload}
            className="mt-4 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-extrabold text-white transition active:scale-[0.98]"
          >
            写真を追加する
          </button>
        </section>
      ) : (
        <section className="liquid-glass rounded-3xl p-3 sm:p-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
            {filteredPhotos.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => openDetail(item)}
                className="group relative aspect-square overflow-hidden rounded-2xl bg-slate-200 transition active:scale-[0.98]"
              >
                <img
                  src={item.url}
                  alt={item.caption || item.eventTitle || item.takenDate}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                {item.expiresAt && (
                  <div className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded-lg bg-amber-500/90 px-1.5 py-0.5 text-[9px] font-extrabold text-white backdrop-blur-sm">
                    <Clock className="h-2.5 w-2.5" />
                    <span>{formatShortDateTime(item.expiresAt)}</span>
                  </div>
                )}
                {item.eventTitle && (
                  <div className="absolute inset-x-1 bottom-1 truncate rounded-lg bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                    {item.eventTitle}
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 写真拡大・メモ編集・削除モーダル */}
      <FloatingModal
        open={Boolean(selectedPhoto)}
        onClose={() => setSelectedPhoto(null)}
        title="写真の詳細"
      >
        {selectedPhoto && (
          <div className="space-y-4">
            <img
              src={selectedPhoto.url}
              alt={selectedPhoto.caption || selectedPhoto.takenDate}
              className="max-h-[55dvh] w-full rounded-2xl bg-slate-100 object-contain"
            />

            <div className="space-y-1 text-xs font-bold text-slate-500">
              <div>
                日付: {(selectedPhoto.eventDate || selectedPhoto.takenDate).replace(/-/g, '/')}
              </div>
              {selectedPhoto.takenAt && (
                <div>撮影: {formatShortDateTime(selectedPhoto.takenAt)}</div>
              )}
              {selectedPhoto.eventTitle && (
                <div className="flex items-center gap-1 text-sky-800">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>
                    予定: {selectedPhoto.eventTitle}
                    {selectedPhoto.eventDate
                      ? `（${selectedPhoto.eventDate.replace(/-/g, '/')}）`
                      : ''}
                  </span>
                </div>
              )}
              {selectedPhoto.expiresAt && (
                <div className="flex items-center gap-1 text-amber-700">
                  <Clock className="h-3.5 w-3.5" />
                  <span>消去予定: {formatShortDateTime(selectedPhoto.expiresAt)}</span>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={captionDraft}
                onChange={(e) => setCaptionDraft(e.target.value)}
                placeholder="メモを入力..."
                className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={handleSaveCaption}
                disabled={saving}
                className="shrink-0 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-50"
              >
                {saving ? '保存中' : '保存'}
              </button>
            </div>

            <div className="rounded-2xl bg-slate-900/5 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-extrabold text-slate-700">
                  <Clock className="h-3.5 w-3.5" />
                  自動消去日時
                </span>
                {selectedPhoto.expiresAt && (
                  <button
                    type="button"
                    disabled={savingExpires}
                    onClick={() => void handleSaveExpiresAt(undefined)}
                    className="text-xs font-extrabold text-rose-600 disabled:opacity-50"
                  >
                    解除する
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="datetime-local"
                  value={expiresDraft}
                  onChange={(e) => setExpiresDraft(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-slate-900"
                />
                <button
                  type="button"
                  disabled={savingExpires || !expiresDraft}
                  onClick={() => {
                    const ts = new Date(expiresDraft).getTime();
                    if (Number.isFinite(ts) && ts > Date.now()) {
                      void handleSaveExpiresAt(ts);
                    }
                  }}
                  className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-xs font-extrabold text-white disabled:opacity-40"
                >
                  {savingExpires ? '更新中' : '設定'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={deleting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500/10 px-4 py-3 text-base font-extrabold text-rose-700 transition active:scale-[0.99] disabled:opacity-50"
            >
              <Trash2 className="h-5 w-5" />
              {deleting ? '削除中...' : 'この写真を削除'}
            </button>
          </div>
        )}
      </FloatingModal>

      <DeleteConfirmModal
        open={confirmDeleteOpen && Boolean(selectedPhoto)}
        title="写真の削除"
        description="この写真をアルバムから削除しますか？削除すると元に戻せません。"
        itemName={selectedPhoto?.caption || selectedPhoto?.takenDate}
        deleting={deleting}
        onCancel={() => {
          if (!deleting) setConfirmDeleteOpen(false);
        }}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          void handleDelete();
        }}
      />
    </div>
  );
}
