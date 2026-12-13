import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  GUIDE_DIFF_ITEMS,
  GUIDE_FAQS,
  GUIDE_FLOW_ITEMS,
  GUIDE_FOLDERS,
  GUIDE_IPHONE_ITEMS,
  GUIDE_QUICK_TAGS,
  GUIDE_SHORTCUT_GROUPS,
  type GuideCategory,
} from '../lib/guideData';

interface GuideViewProps {
  activeCategory: GuideCategory;
  onSelectCategory: (category: GuideCategory) => void;
}

const CATEGORY_PILLS: Array<{ id: GuideCategory; label: string }> = [
  { id: 'all', label: 'すべて' },
  { id: 'folders', label: '📁 フォルダ' },
  { id: 'shortcuts', label: '⌨️ キー' },
  { id: 'diff', label: '💡 Winとの違い' },
  { id: 'iphone', label: '📱 iPhone' },
  { id: 'faq', label: '🆘 Q&A' },
];

function matchesQuery(query: string, ...fields: Array<string | undefined>): boolean {
  if (!query) return true;
  const normalized = query.trim().toLowerCase();
  return fields.some((f) => f && f.toLowerCase().includes(normalized));
}

/**
 * ゆうの Mac & iPhone かんたんガイド画面
 */
export function GuideView({ activeCategory, onSelectCategory }: GuideViewProps) {
  const [query, setQuery] = useState('');

  const filteredFolders = useMemo(
    () =>
      GUIDE_FOLDERS.filter((item) =>
        matchesQuery(
          query,
          item.name,
          item.subtitle,
          item.role,
          item.merit,
          item.caution,
          item.examples,
          item.keywords
        )
      ),
    [query]
  );

  const showFlow = useMemo(
    () =>
      matchesQuery(
        query,
        '保存 どこ 迷う フォルダ フロー 使い分け',
        ...GUIDE_FLOW_ITEMS.flatMap((f) => [f.question, f.answer, f.note])
      ),
    [query]
  );

  const filteredShortcuts = useMemo(
    () =>
      GUIDE_SHORTCUT_GROUPS.filter((group) =>
        matchesQuery(
          query,
          group.title,
          group.subtitle,
          group.keywords,
          ...group.rows.flatMap((r) => [r.label, r.winNote, ...r.keys])
        )
      ),
    [query]
  );

  const filteredDiffs = useMemo(
    () =>
      GUIDE_DIFF_ITEMS.filter((item) =>
        matchesQuery(
          query,
          item.title,
          item.subtitle,
          item.keywords,
          ...item.points
        )
      ),
    [query]
  );

  const filteredIphone = useMemo(
    () =>
      GUIDE_IPHONE_ITEMS.filter((item) =>
        matchesQuery(
          query,
          item.title,
          item.subtitle,
          item.keywords,
          ...item.points
        )
      ),
    [query]
  );

  const filteredFaqs = useMemo(
    () =>
      GUIDE_FAQS.filter((item) =>
        matchesQuery(query, item.question, item.answer, item.keywords)
      ),
    [query]
  );

  const showFoldersSection =
    (activeCategory === 'all' || activeCategory === 'folders') &&
    (showFlow || filteredFolders.length > 0);
  const showShortcutsSection =
    (activeCategory === 'all' || activeCategory === 'shortcuts') &&
    filteredShortcuts.length > 0;
  const showDiffSection =
    (activeCategory === 'all' || activeCategory === 'diff') &&
    filteredDiffs.length > 0;
  const showIphoneSection =
    (activeCategory === 'all' || activeCategory === 'iphone') &&
    filteredIphone.length > 0;
  const showFaqSection =
    (activeCategory === 'all' || activeCategory === 'faq') &&
    filteredFaqs.length > 0;

  const hasAnyResult =
    showFoldersSection ||
    showShortcutsSection ||
    showDiffSection ||
    showIphoneSection ||
    showFaqSection;

  const handleTagClick = (tagQuery: string) => {
    setQuery(tagQuery);
    onSelectCategory('all');
  };

  return (
    <div className="space-y-5">
      {/* 検索＆カテゴリ */}
      <section className="liquid-glass rounded-3xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-sky-500/15 px-3 py-1 text-xs font-extrabold text-sky-900">
            🍎 MacBook Air ＋ 📱 iPhone 17e
          </span>
          <span className="text-xs font-bold text-slate-500">困ったときのメモ</span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="知りたい言葉を入力（例：スクショ、保存）"
            className="w-full rounded-2xl border border-slate-200/80 bg-white/90 py-3.5 pl-11 pr-11 text-base font-bold text-slate-900 outline-none focus:border-slate-900"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="検索をクリア"
              className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-200/80 text-slate-700 active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* よく探すタグ */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {GUIDE_QUICK_TAGS.map((tag) => (
            <button
              key={tag.query}
              type="button"
              onClick={() => handleTagClick(tag.query)}
              className="rounded-full bg-white/80 px-3 py-1.5 text-xs font-extrabold text-slate-700 transition hover:bg-white active:scale-95"
            >
              {tag.label}
            </button>
          ))}
        </div>

        {/* カテゴリピル */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5">
          {CATEGORY_PILLS.map((pill) => {
            const selected = activeCategory === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onSelectCategory(pill.id)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold transition active:scale-95 ${
                  selected
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white/70 text-slate-700 hover:bg-white'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </section>

      {!hasAnyResult && (
        <div className="liquid-glass rounded-3xl p-8 text-center">
          <div className="text-lg font-extrabold text-slate-800">
            見つかりませんでした 💦
          </div>
          <p className="mt-1.5 text-sm font-bold text-slate-500">
            別の言葉で試すか、スクショしてかずひろに聞いてね！
          </p>
        </div>
      )}

      {/* 1. フォルダの使い分け */}
      {showFoldersSection && (
        <section className="space-y-3">
          <h2 className="px-1 text-lg font-black text-slate-900">
            📁 5つのフォルダ使い分け
          </h2>

          {showFlow && (
            <div className="liquid-glass rounded-3xl p-4">
              <div className="mb-2.5 text-sm font-black text-sky-900">
                ✨ 迷ったらここ！3秒で決まる保存先
              </div>
              <div className="space-y-2">
                {GUIDE_FLOW_ITEMS.map((item) => (
                  <div
                    key={item.question}
                    className="rounded-2xl bg-white/75 p-3"
                  >
                    <div className="text-sm font-bold text-slate-700">
                      {item.question}
                    </div>
                    <div className="mt-0.5 text-base font-black text-slate-900">
                      → {item.answer}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-slate-500">
                      {item.note}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredFolders.map((folder) => (
            <article
              key={folder.id}
              className="liquid-glass rounded-3xl p-4 space-y-2.5"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-xl">
                  {folder.emoji}
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    {folder.name}
                  </h3>
                  <div className="text-xs font-bold text-slate-500">
                    {folder.subtitle}
                  </div>
                </div>
              </div>

              <div className="text-sm font-bold text-slate-800">
                役割：{folder.role}
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="rounded-2xl bg-emerald-500/12 px-3 py-2 font-bold text-emerald-950">
                  ⭕ {folder.merit}
                </div>
                <div className="rounded-2xl bg-amber-500/12 px-3 py-2 font-bold text-amber-950">
                  ⚠️ {folder.caution}
                </div>
                <div className="rounded-2xl bg-white/70 px-3 py-2 text-xs font-bold text-slate-600">
                  例：{folder.examples}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* 2. ショートカット */}
      {showShortcutsSection && (
        <section className="space-y-3">
          <h2 className="px-1 text-lg font-black text-slate-900">
            ⌨️ 基本ショートカット
          </h2>
          <div className="rounded-2xl bg-sky-500/12 px-4 py-3 text-sm font-bold text-sky-950">
            合言葉：Windowsの <span className="font-black">Ctrl</span> は、Macの{' '}
            <span className="font-black">⌘ Command</span>（スペースの隣）
          </div>

          {filteredShortcuts.map((group) => (
            <article key={group.id} className="liquid-glass rounded-3xl p-4">
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-lg font-black">
                  {group.emoji}
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {group.title}
                  </h3>
                  <div className="text-xs font-bold text-slate-500">
                    {group.subtitle}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-200/70">
                {group.rows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-800">
                        {row.label}
                      </div>
                      {row.winNote && (
                        <div className="text-xs font-bold text-slate-400">
                          {row.winNote}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                      {row.keys.map((k, idx) => (
                        <span key={`${row.label}-${k}`} className="inline-flex items-center gap-1">
                          {idx > 0 && (
                            <span className="text-xs font-bold text-slate-400">+</span>
                          )}
                          <kbd className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-black text-slate-900 shadow-xs">
                            {k}
                          </kbd>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </section>
      )}

      {/* 3. Windowsとの違い */}
      {showDiffSection && (
        <section className="space-y-3">
          <h2 className="px-1 text-lg font-black text-slate-900">
            💡 Win→Macで「えっ？！」となる点
          </h2>

          {filteredDiffs.map((item) => (
            <article key={item.id} className="liquid-glass rounded-3xl p-4">
              <div className="mb-2 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-xl">
                  {item.emoji}
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {item.title}
                  </h3>
                  <div className="text-xs font-bold text-slate-500">
                    {item.subtitle}
                  </div>
                </div>
              </div>
              <ul className="space-y-1.5 text-sm font-bold leading-relaxed text-slate-700">
                {item.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}

      {/* 4. iPhone連携 */}
      {showIphoneSection && (
        <section className="space-y-3">
          <h2 className="px-1 text-lg font-black text-slate-900">
            📱 iPhone 17e × Mac 連携ワザ
          </h2>

          {filteredIphone.map((item) => (
            <article key={item.id} className="liquid-glass rounded-3xl p-4">
              <div className="mb-2 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-xl">
                  {item.emoji}
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {item.title}
                  </h3>
                  <div className="text-xs font-bold text-slate-500">
                    {item.subtitle}
                  </div>
                </div>
              </div>
              <ul className="space-y-1.5 text-sm font-bold leading-relaxed text-slate-700">
                {item.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}

      {/* 5. 困ったときQ&A */}
      {showFaqSection && (
        <section className="space-y-3">
          <h2 className="px-1 text-lg font-black text-slate-900">
            🆘 困ったとき Q&amp;A
          </h2>

          {filteredFaqs.map((faq) => (
            <article key={faq.id} className="liquid-glass rounded-3xl p-4">
              <div className="text-base font-black text-slate-900">
                Q. {faq.question}
              </div>
              <p className="mt-1.5 text-sm font-bold leading-relaxed text-slate-700">
                A. {faq.answer}
              </p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
