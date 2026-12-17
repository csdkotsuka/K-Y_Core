import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Gift,
  Plus,
  Ticket,
} from 'lucide-react';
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
  onChangeStatusFilter: (status: WishlistFilterStatus) => void;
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
  onChangeStatusFilter,
  authorFilter,
  onChangeAuthorFilter,
  onToggleAchieved,
  onOpenAdd,
  onOpenEdit,
}: WishlistViewProps) {
  const [ticketsOnly, setTicketsOnly] = useState(false);
  const [showAchievedBottom, setShowAchievedBottom] = useState(false);

  const wantCount = items.filter((i) => !i.achieved).length;
  const achievedCount = items.filter((i) => i.achieved).length;
  const ticketCount = items.filter((i) => Boolean(i.ticketType) && !i.achieved).length;

  const wantItems = items
    .filter((item) => {
      if (item.achieved) return false;
      if (authorFilter !== 'all' && item.addedBy !== authorFilter) return false;
      if (ticketsOnly && !item.ticketType) return false;
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  const achievedItems = items
    .filter((item) => {
      if (!item.achieved) return false;
      if (authorFilter !== 'all' && item.addedBy !== authorFilter) return false;
      if (ticketsOnly && !item.ticketType) return false;
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="space-y-4">
      {/* サマリーカード */}
      <section className="liquid-glass rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-500">
              {statusFilter === 'achieved'
                ? '叶ったリスト'
                : statusFilter === 'all'
                  ? 'すべてのリスト'
                  : 'ほしい・やりたいリスト'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-black tracking-tight text-slate-900">
                {statusFilter === 'achieved'
                  ? achievedCount
                  : statusFilter === 'all'
                    ? items.length
                    : wantCount}
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeStatusFilter(statusFilter === 'achieved' ? 'want' : 'achieved')
                }
                className="text-base font-bold text-slate-500 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-800"
              >
                {statusFilter === 'achieved'
                  ? `件（ほしい ${wantCount}件）`
                  : `件（叶った ${achievedCount}件）`}
              </button>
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

        {/* 状態タブ（ほしい / 叶った / すべて） */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-900/5 p-1">
          {(
            [
              { id: 'want', label: 'ほしい', count: wantCount },
              { id: 'achieved', label: '叶った', count: achievedCount },
              { id: 'all', label: 'すべて', count: items.length },
            ] as const
          ).map((tab) => {
            const selected = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeStatusFilter(tab.id)}
                className={`rounded-xl py-2 text-xs font-extrabold transition active:scale-95 ${
                  selected
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        {/* 入れた人フィルタ + チケット絞り込み */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5">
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
          <button
            type="button"
            onClick={() => setTicketsOnly((prev) => !prev)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-sm font-extrabold transition active:scale-95 ${
              ticketsOnly
                ? 'bg-amber-500 text-white shadow-sm'
                : 'bg-amber-500/12 text-amber-800 hover:bg-amber-500/20'
            }`}
          >
            <Ticket className="h-4 w-4" />
            <span>チケット{ticketCount > 0 ? ` (${ticketCount})` : ''}</span>
          </button>
        </div>
      </section>

      {/* ウィッシュリスト一覧 */}
      {(() => {
        const renderWishlistItem = (item: WishlistItem) => {
          const authorMeta =
            WISHLIST_AUTHOR_META[item.addedBy] || WISHLIST_AUTHOR_META.shared;
          const isReward = item.ticketType === 'reward';
          const isRequest = item.ticketType === 'request';
          const isTicket = isReward || isRequest;

          const cardClass = isReward
            ? 'border-2 border-dashed border-amber-400/70 bg-gradient-to-r from-amber-50/90 via-white/85 to-white/80 shadow-xs'
            : isRequest
              ? 'border-2 border-dashed border-rose-400/70 bg-gradient-to-r from-rose-50/90 via-white/85 to-white/80 shadow-xs'
              : 'liquid-glass';

          return (
            <li
              key={item.id}
              className={`${cardClass} flex items-start gap-3.5 rounded-3xl p-4 transition ${
                item.achieved ? 'opacity-65' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => void onToggleAchieved(item)}
                aria-label={
                  isTicket
                    ? item.achieved
                      ? '未使用に戻す'
                      : 'チケットを使う'
                    : item.achieved
                      ? 'ほしいに戻す'
                      : '叶ったにする'
                }
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90 ${
                  item.achieved
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : isReward
                      ? 'border-amber-400 bg-amber-50 text-amber-500 hover:bg-amber-100'
                      : isRequest
                        ? 'border-rose-400 bg-rose-50 text-rose-500 hover:bg-rose-100'
                        : 'border-slate-300 bg-white/80 text-transparent hover:border-slate-500'
                }`}
              >
                {item.achieved ? (
                  <Check className="h-5 w-5" strokeWidth={3} />
                ) : isReward ? (
                  <Gift className="h-4 w-4" />
                ) : isRequest ? (
                  <Ticket className="h-4 w-4" />
                ) : (
                  <Check className="h-5 w-5" strokeWidth={3} />
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenEdit(item)}
                className="min-w-0 flex-1 text-left"
              >
                {isTicket && (
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        isReward
                          ? 'bg-amber-500/20 text-amber-900'
                          : 'bg-rose-500/20 text-rose-900'
                      }`}
                    >
                      {isReward ? (
                        <>
                          <Gift className="h-3 w-3" />
                          <span>ご褒美チケット</span>
                        </>
                      ) : (
                        <>
                          <Ticket className="h-3 w-3" />
                          <span>おねだりチケット</span>
                        </>
                      )}
                    </span>
                    {item.achieved && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                        使用済み
                      </span>
                    )}
                  </div>
                )}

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

                  {isTicket && !item.achieved && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        void onToggleAchieved(item);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          void onToggleAchieved(item);
                        }
                      }}
                      className={`ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold text-white shadow-xs transition active:scale-95 ${
                        isReward ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                    >
                      チケットを使う
                    </span>
                  )}
                </div>
              </button>
            </li>
          );
        };

        return (
          <>
            {statusFilter !== 'achieved' && (
              wantItems.length === 0 ? (
                <div className="liquid-glass rounded-3xl p-8 text-center">
                  <div className="text-lg font-extrabold text-slate-700">
                    {ticketsOnly
                      ? '該当するチケットはありません'
                      : 'ほしいリストはまだありません'}
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-slate-500">
                    「追加」ボタンから欲しいものやチケットを登録できます
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">{wantItems.map(renderWishlistItem)}</ul>
              )
            )}

            {statusFilter === 'achieved' ? (
              achievedItems.length === 0 ? (
                <div className="liquid-glass rounded-3xl p-8 text-center">
                  <div className="text-lg font-extrabold text-slate-700">
                    {ticketsOnly
                      ? '使用済みのチケットはありません'
                      : '叶ったリストはまだありません'}
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-slate-500">
                    叶った項目がここに表示されます
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">{achievedItems.map(renderWishlistItem)}</ul>
              )
            ) : (
              achievedItems.length > 0 && (
                <section className="space-y-3 pt-2">
                  {statusFilter === 'want' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowAchievedBottom((prev) => !prev)}
                        className="liquid-glass-pill flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold text-slate-700 transition active:scale-[0.99]"
                      >
                        {showAchievedBottom ? (
                          <>
                            <ChevronUp className="h-4 w-4" />
                            <span>叶ったリストを隠す（{achievedItems.length}件）</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-4 w-4" />
                            <span>叶ったリストを表示する（{achievedItems.length}件）</span>
                          </>
                        )}
                      </button>
                      {showAchievedBottom && (
                        <ul className="space-y-3">
                          {achievedItems.map(renderWishlistItem)}
                        </ul>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between px-1">
                        <h3 className="text-xs font-extrabold tracking-wide text-slate-500">
                          叶ったリスト（{achievedItems.length}件）
                        </h3>
                      </div>
                      <ul className="space-y-3">
                        {achievedItems.map(renderWishlistItem)}
                      </ul>
                    </>
                  )}
                </section>
              )
            )}
          </>
        );
      })()}
    </div>
  );
}
