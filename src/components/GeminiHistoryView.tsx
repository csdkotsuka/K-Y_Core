import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, MapPin, Radio, Trash2 } from 'lucide-react';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { FloatingModal } from './FloatingModal';
import { LiveSnapshotMap } from './LiveSnapshotMap';
import type { GeminiLiveHistorySession, GeminiLiveLocation } from '../types/geminiHistory';

interface PreviewSnapshot {
  imageUrl: string;
  location?: GeminiLiveLocation;
  createdAt?: number;
}

interface GeminiHistoryViewProps {
  sessions: GeminiLiveHistorySession[];
  onDelete: (id: string) => Promise<void>;
}

function formatSessionDate(ms: number): string {
  return new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function GeminiHistoryView({ sessions, onDelete }: GeminiHistoryViewProps) {
  // 初期状態はすべて折りたたみ（見出しと日時のみ表示し、タップで詳細を開く）
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GeminiLiveHistorySession | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);
  const [previewSnapshot, setPreviewSnapshot] = useState<PreviewSnapshot | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-3">
      {sessions.length === 0 ? (
        <section className="liquid-glass rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-700">
            <Radio className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-lg font-black text-slate-900">
            まだ Live 会話の履歴がありません
          </h2>
          <p className="mt-1.5 text-sm font-semibold text-slate-500">
            右下の Gemini ボタンから「カメラ分析」→「Live」で会話すると、ここにやりとりが自動で残ります。
          </p>
        </section>
      ) : (
        sessions.map((session) => {
          const isOpen = expandedId === session.id;
          const legacySnapshots = session.snapshots || [];
          const inlineSnapshotCount = session.turns.filter((t) =>
            Boolean(t.imageUrl)
          ).length;
          const snapshotCount =
            inlineSnapshotCount > 0 ? inlineSnapshotCount : legacySnapshots.length;
          const showLegacyStrip =
            inlineSnapshotCount === 0 && legacySnapshots.length > 0;
          return (
            <section
              key={session.id}
              className="liquid-glass overflow-hidden rounded-3xl transition"
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : session.id)}
                className="flex w-full items-center gap-3 px-5 py-4 text-left transition active:bg-white/40"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700">
                  <Radio className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-black text-slate-900">
                    {session.title}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
                    <span>{formatSessionDate(session.startedAt)}</span>
                    <span>•</span>
                    <span>{session.speakerName}</span>
                    {snapshotCount > 0 && (
                      <>
                        <span>•</span>
                        <span>📷 {snapshotCount}枚</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="shrink-0 text-slate-500">
                  {isOpen ? (
                    <ChevronUp className="h-5 w-5" />
                  ) : (
                    <ChevronDown className="h-5 w-5" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="space-y-3 border-t border-slate-200/70 bg-white/60 p-5">
                  {showLegacyStrip && (
                    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                      {legacySnapshots.map((src, idx) => (
                        <button
                          key={`${session.id}-snap-${idx}`}
                          type="button"
                          onClick={() => setPreviewSnapshot({ imageUrl: src })}
                          className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-white/90 bg-slate-900/5 shadow-xs transition active:scale-95"
                        >
                          <img
                            src={src}
                            alt={`会話中の映像 ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {session.turns.map((turn) =>
                      turn.imageUrl ? (
                        <div
                          key={turn.id}
                          className="rounded-2xl border border-slate-200/70 bg-white/80 p-2.5 shadow-xs"
                        >
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-extrabold text-slate-500">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>📷 会話中のカメラ映像</span>
                              {turn.location && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/12 px-2 py-0.5 text-[10px] font-extrabold text-sky-800">
                                  <MapPin className="h-3 w-3" />
                                  {turn.location.areaLabel || '位置情報あり'}
                                </span>
                              )}
                            </div>
                            <span>{formatSessionDate(turn.createdAt)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSnapshot({
                                imageUrl: turn.imageUrl!,
                                location: turn.location,
                                createdAt: turn.createdAt,
                              })
                            }
                            className="block w-full overflow-hidden rounded-xl bg-slate-900/5 transition active:scale-[0.99]"
                          >
                            <img
                              src={turn.imageUrl}
                              alt="会話中のカメラ映像"
                              className="max-h-48 w-full object-cover"
                            />
                          </button>
                        </div>
                      ) : (
                        <div
                          key={turn.id}
                          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                            turn.role === 'user'
                              ? 'bg-indigo-50/90 font-semibold text-slate-800'
                              : 'bg-white/95 font-bold text-slate-900 shadow-xs'
                          }`}
                        >
                          <div
                            className={`mb-1 text-[11px] font-extrabold ${
                              turn.role === 'user'
                                ? 'text-indigo-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {turn.role === 'user' ? session.speakerName : 'Gemini'}
                          </div>
                          <div className="whitespace-pre-wrap">{turn.text}</div>
                        </div>
                      )
                    )}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(session)}
                      className="flex items-center gap-1.5 rounded-xl bg-rose-500/12 px-3 py-2 text-xs font-extrabold text-rose-700 transition active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>履歴を削除</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })
      )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Gemini履歴の削除"
        description="この会話履歴を削除しますか？削除すると元に戻せません。"
        itemName={deleteTarget?.title}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <FloatingModal
        open={Boolean(previewSnapshot)}
        onClose={() => setPreviewSnapshot(null)}
        title="会話中のカメラ映像"
      >
        {previewSnapshot && (
          <div className="space-y-4">
            <img
              src={previewSnapshot.imageUrl}
              alt="会話中のカメラ映像"
              className="max-h-[45dvh] w-full rounded-2xl bg-slate-900/5 object-contain"
            />

            {previewSnapshot.location ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-extrabold text-sky-900">
                    <MapPin className="h-3.5 w-3.5 text-sky-600" />
                    <span>
                      {previewSnapshot.location.areaLabel ||
                        `${previewSnapshot.location.lat.toFixed(4)}, ${previewSnapshot.location.lng.toFixed(4)}`}
                    </span>
                  </div>
                  <a
                    href={`https://maps.apple.com/?ll=${previewSnapshot.location.lat},${previewSnapshot.location.lng}&q=${encodeURIComponent(
                      previewSnapshot.location.areaLabel || '撮影地点'
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-slate-900/8 px-3 py-1 text-xs font-extrabold text-slate-800 hover:bg-slate-900/15"
                  >
                    <span>Appleマップで開く</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <LiveSnapshotMap
                  lat={previewSnapshot.location.lat}
                  lng={previewSnapshot.location.lng}
                  label={previewSnapshot.location.areaLabel || '撮影地点'}
                />
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-900/5 px-4 py-3 text-xs font-bold text-slate-500">
                この写真には撮影時の位置情報がありません
              </div>
            )}
          </div>
        )}
      </FloatingModal>
    </div>
  );
}
