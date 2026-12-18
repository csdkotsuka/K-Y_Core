import { useState } from 'react';
import { ChevronDown, ChevronUp, Radio, Trash2 } from 'lucide-react';
import type { GeminiLiveHistorySession } from '../types/geminiHistory';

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
  const [expandedId, setExpandedId] = useState<string | null>(
    sessions[0]?.id || null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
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
          return (
            <section
              key={session.id}
              className="liquid-glass overflow-hidden rounded-3xl transition"
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : session.id)}
                className="flex w-full items-center gap-3 p-5 text-left transition active:bg-white/40"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700">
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
                    <span>•</span>
                    <span>{session.turns.length}件のやりとり</span>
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
                  <div className="space-y-2.5">
                    {session.turns.map((turn) => (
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
                    ))}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={deletingId === session.id}
                      onClick={() => void handleDelete(session.id)}
                      className="flex items-center gap-1.5 rounded-xl bg-rose-500/12 px-3 py-2 text-xs font-extrabold text-rose-700 transition active:scale-95 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{deletingId === session.id ? '削除中...' : '履歴を削除'}</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
