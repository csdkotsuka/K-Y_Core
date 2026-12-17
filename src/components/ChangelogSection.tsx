import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, History, RefreshCw } from 'lucide-react';
import { fetchChangelog, type ChangelogItem } from '../lib/changelogService';

interface ChangelogSectionProps {
  compactPadding?: boolean;
}

export function ChangelogSection({ compactPadding = false }: ChangelogSectionProps) {
  const [changelog, setChangelog] = useState<ChangelogItem[]>([]);
  const [changelogSource, setChangelogSource] = useState<'github' | 'build' | 'none'>('none');
  const [changelogLoading, setChangelogLoading] = useState(true);
  const [showAllChangelog, setShowAllChangelog] = useState(false);

  const loadChangelog = useCallback(async () => {
    setChangelogLoading(true);
    try {
      const res = await fetchChangelog();
      setChangelog(res.items);
      setChangelogSource(res.source);
    } finally {
      setChangelogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadChangelog();
  }, [loadChangelog]);

  return (
    <section className={`liquid-glass rounded-3xl ${compactPadding ? 'p-5' : 'p-6'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-900/8 text-slate-700">
            <History className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">更新履歴</h2>
              {changelogSource !== 'none' && (
                <span className="rounded-full bg-slate-900/5 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-600">
                  {changelogSource === 'github' ? 'GitHub同期' : 'ビルド履歴'}
                </span>
              )}
            </div>
            <div className="text-xs font-bold text-slate-500">
              アプリの主なアップデート一覧
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadChangelog()}
          disabled={changelogLoading}
          aria-label="更新履歴を再読み込み"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900/5 text-slate-600 transition active:scale-95 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${changelogLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="mt-4 space-y-2">
        {changelogLoading && changelog.length === 0 ? (
          <div className="rounded-2xl bg-white/75 px-4 py-4 text-sm font-bold text-slate-500">
            更新履歴を読み込み中...
          </div>
        ) : changelog.length === 0 ? (
          <div className="rounded-2xl bg-white/75 px-4 py-4 text-sm font-bold text-slate-500">
            更新履歴を取得できませんでした。
          </div>
        ) : (
          (showAllChangelog ? changelog : changelog.slice(0, 6)).map((item) => (
            <div
              key={`${item.sha}-${item.date}`}
              className="rounded-2xl bg-white/75 px-4 py-3"
            >
              <div className="text-xs font-extrabold text-slate-400">
                {item.date.replaceAll('-', '/')}
              </div>
              <div className="mt-0.5 text-sm font-bold leading-snug text-slate-900">
                {item.summary}
              </div>
            </div>
          ))
        )}
      </div>

      {changelog.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAllChangelog((prev) => !prev)}
          className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900/5 text-sm font-extrabold text-slate-700 transition active:scale-[0.99]"
        >
          {showAllChangelog ? (
            <>
              <ChevronUp className="h-4 w-4" />
              <span>閉じる</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" />
              <span>すべて表示（全{changelog.length}件）</span>
            </>
          )}
        </button>
      )}
    </section>
  );
}
