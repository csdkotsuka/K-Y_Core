import { Check, ExternalLink, Plus } from 'lucide-react';
import type {
  WishlistAuthor,
  WishlistCategory,
  WishlistFilterStatus,
  WishlistItem,
} from '../types/wishlist';

export type WishlistAuthorFilter = 'all' | WishlistAuthor;

interface WishlistViewProps {
  items: WishlistItem[];
  statusFilter: WishlistFilterStatus;
  authorFilter: WishlistAuthorFilter;
  onChangeAuthorFilter: (filter: WishlistAuthorFilter) => void;
  onToggleAchieved: (item: WishlistItem) => Promise<void>;
  onOpenAdd: () => void;
  onOpenEdit: (item: WishlistItem) => void;
}

const AUTHOR_FILTERS: Array<{ id: WishlistAuthorFilter; label: string }> = [
  { id: 'all', label: '全員' },
  { id: 'kazuhiro', label: 'かずひろ' },
  { id: 'yu', label: 'ゆう' },
  { id: 'shared', label: 'ふたり' },
];

export const WISHLIST_AUTHOR_META: Record<
  WishlistAuthor,
  { label: string; badgeClass: string; dotClass: string }
> = {
  kazuhiro: {
    label: 'かずひろ',
    badgeClass: 'bg-sky-500/15 text-sky-800',
    dotClass: 'bg-sky-500',
  },
  yu: {
    label: 'ゆう',
    badgeClass: 'bg-rose-500/15 text-rose-800',
    dotClass: 'bg-rose-500',
  },
  shared: {
    label: 'ふたり',
    badgeClass: 'bg-violet-500/15 text-violet-800',
    dotClass: 'bg-violet-500',
  },
};

export const WISHLIST_CATEGORY_LABELS: Record<WishlistCategory, string> = {
  item: '欲しいモノ',
  place: '行きたい場所',
  food: '食べたい',
  experience: '体験・イベント',
  other: 'その他',
};

export function WishlistView({
  items,
  statusFilter,
  authorFilter,
  onChangeAuthorFilter,
  onToggleAchieved,
  onOpenAdd,
  onOpenEdit,
}: WishlistViewProps) {
  const wantCount = items.filter((i) => !i.achieved).length;
  const achievedCount = items.filter((i) => i.achieved).length;

  const filteredItems = items
    .filter((item) => {
      if (statusFilter === 'want' && item.achieved) return false;
      if (statusFilter === 'achieved' && !item.achieved) return false;
      if (authorFilter !== 'all' && item.addedBy !== authorFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.achieved !== b.achieved) return a.achieved ? 1 : -1;
      return b.createdAt - a.createdAt;
    });

  return (
    <div className="space-y-4">
      {/* サマリーカード */}
      <section className="liquid-glass rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-500">ほしい・やりたいリスト</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-black tracking-tight text-slate-900">
                {wantCount}
              </span>
              <span className="text-base font-bold text-slate-500">
                件（叶った {achievedCount}件）
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdd}
            className="flex h-13 items-center gap-1.5 rounded-2xl bg-slate-900 px-4 text-base font-extrabold text-white shadow-md transition active:scale-95"
          >
            <Plus className="h-5 w-5" strokeWidth={2.5} />
            <span>追加</span>
          </button>
        </div>

        {/* 入れた人フィルタ */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-0.5">
          {AUTHOR_FILTERS.map((f) => {
            const selected = authorFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeAuthorFilter(f.id)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-extrabold transition active:scale-95 ${
                  selected
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white/70 text-slate-700 hover:bg-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ウィッシュリスト一覧 */}
      {filteredItems.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-8 text-center">
          <div className="text-lg font-extrabold text-slate-700">
            {statusFilter === 'achieved'
              ? '叶ったリストはまだありません'
              : 'ウィッシュリストはまだありません'}
          </div>
          <p className="mt-1.5 text-sm font-bold text-slate-500">
            「追加」ボタンから欲しいものや行きたい場所を登録できます
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredItems.map((item) => {
            const authorMeta =
              WISHLIST_AUTHOR_META[item.addedBy] || WISHLIST_AUTHOR_META.shared;

            return (
              <li
                key={item.id}
                className={`liquid-glass flex items-start gap-3.5 rounded-3xl p-4 transition ${
                  item.achieved ? 'opacity-65' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => void onToggleAchieved(item)}
                  aria-label={item.achieved ? 'ほしいに戻す' : '叶ったにする'}
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90 ${
                    item.achieved
                      ? 'border-emerald-500 bg-emerald-500 text-white'
                      : 'border-slate-300 bg-white/80 text-transparent hover:border-slate-500'
                  }`}
                >
                  <Check className="h-5 w-5" strokeWidth={3} />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenEdit(item)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div
                    className={`text-lg font-extrabold leading-snug ${
                      item.achieved
                        ? 'text-slate-500 line-through'
                        : 'text-slate-900'
                    }`}
                  >
                    {item.title}
                  </div>

                  {item.memo && (
                    <p className="mt-1 line-clamp-2 text-sm font-medium text-slate-600">
                      {item.memo}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold ${authorMeta.badgeClass}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${authorMeta.dotClass}`} />
                      {authorMeta.label}が追加
                    </span>

                    <span className="rounded-full bg-slate-900/8 px-2.5 py-1 text-xs font-extrabold text-slate-700">
                      {WISHLIST_CATEGORY_LABELS[item.category]}
                    </span>

                    {typeof item.priceEstimate === 'number' && item.priceEstimate > 0 && (
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                        約 ¥{item.priceEstimate.toLocaleString('ja-JP')}
                      </span>
                    )}

                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-900/10 px-2.5 py-1 text-xs font-extrabold text-slate-800 hover:bg-slate-900/15"
                      >
                        <ExternalLink className="h-3 w-3" />
                        リンク
                      </a>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
