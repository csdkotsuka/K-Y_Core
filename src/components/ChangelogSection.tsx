import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, History, RefreshCw } from 'lucide-react';
import {
  detectFeatureTag,
  fetchChangelog,
  type ChangelogItem,
  type FeatureTag,
} from '../lib/changelogService';

const FEATURE_BADGE_STYLES: Record<FeatureTag, string> = {
  実践スタジオ: 'bg-emerald-500/15 text-emerald-800',
  'P・SPO': 'bg-orange-500/15 text-orange-800',
  請求書: 'bg-amber-500/15 text-amber-800',
  '会計・収支': 'bg-sky-500/15 text-sky-800',
  カレンダー: 'bg-indigo-500/15 text-indigo-800',
  メッセージ: 'bg-pink-500/15 text-pink-800',
  共有スペース: 'bg-violet-500/15 text-violet-800',
  ウィッシュリスト: 'bg-rose-500/15 text-rose-800',
  アルバム: 'bg-teal-500/15 text-teal-800',
  ガイド: 'bg-cyan-500/15 text-cyan-800',
  '設定・認証': 'bg-slate-900/10 text-slate-700',
  全体UI: 'bg-blue-500/12 text-blue-800',
};

export function ChangelogSection() {
  const [changelog, setChangelog] = useState<ChangelogItem[]>([]);
  const [changelogSource, setChangelogSource] = useState<'github' | 'build' | 'none'>('none');
  const [changelogLoading, setChangelogLoading] = useState(true);
  const [showAllChangelog, setShowAllChangelog] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState<FeatureTag | 'all'>('all');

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

  const enrichedItems = useMemo(
    () =>
      changelog.map((item) => {
        const { feature, displaySummary } = detectFeatureTag(item.summary, item.sha);
        return {
          ...item,
          feature,
          displaySummary,
        };
      }),
    [changelog]
  );

  const availableFeatures = useMemo(() => {
    const seen = new Set<FeatureTag>();
    for (const item of enrichedItems) {
      seen.add(item.feature);
    }
    return Array.from(seen);
  }, [enrichedItems]);

  const filteredItems = useMemo(
    () =>
      selectedFeature === 'all'
        ? enrichedItems
        : enrichedItems.filter((item) => item.feature === selectedFeature),
    [enrichedItems, selectedFeature]
  );

  const visibleItems = showAllChangelog ? filteredItems : filteredItems.slice(0, 8);

  return (
    <section className="liquid-glass rounded-3xl p-6">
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
              アプリ全体のアップデート（全{enrichedItems.length}件）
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

      {availableFeatures.length > 1 && (
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedFeature('all')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition active:scale-95 ${
              selectedFeature === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white/75 text-slate-700'
            }`}
          >
            すべて
          </button>
          {availableFeatures.map((feature) => (
            <button
              key={feature}
              type="button"
              onClick={() => {
                setSelectedFeature(feature);
                setShowAllChangelog(true);
              }}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                selectedFeature === feature
                  ? 'bg-slate-900 text-white'
                  : 'bg-white/75 text-slate-700'
              }`}
            >
              {feature}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 space-y-2">
        {changelogLoading && changelog.length === 0 ? (
          <div className="rounded-2xl bg-white/75 px-4 py-4 text-sm font-bold text-slate-500">
            更新履歴を読み込み中...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl bg-white/75 px-4 py-4 text-sm font-bold text-slate-500">
            該当する更新履歴がありません。
          </div>
        ) : (
          visibleItems.map((item) => (
            <div
              key={`${item.sha}-${item.date}`}
              className="rounded-2xl bg-white/75 px-4 py-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-slate-400">
                  {item.date.replaceAll('-', '/')}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${FEATURE_BADGE_STYLES[item.feature]}`}
                >
                  {item.feature}
                </span>
              </div>
              <div className="mt-1 text-sm font-bold leading-snug text-slate-900">
                {item.displaySummary}
              </div>
            </div>
          ))
        )}
      </div>

      {filteredItems.length > 8 && (
        <button
          type="button"
          onClick={() => setShowAllChangelog((prev) => !prev)}
          className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900/5 text-sm font-extrabold text-slate-700 transition active:scale-[0.99]"
        >
          {showAllChangelog ? (
            <>
              <ChevronUp className="h-4 w-4" />
              <span>折りたたむ</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" />
              <span>すべて表示（全{filteredItems.length}件）</span>
            </>
          )}
        </button>
      )}
    </section>
  );
}
