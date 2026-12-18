import { useEffect, useState, type FormEvent } from 'react';
import { Gift, Ticket, Trash2 } from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { WISHLIST_AUTHOR_META, WISHLIST_CATEGORY_LABELS } from './WishlistView';
import type {
  WishlistAuthor,
  WishlistCategory,
  WishlistItem,
  WishlistTicketType,
} from '../types/wishlist';

interface WishlistModalProps {
  open: boolean;
  initialItem: WishlistItem | null;
  defaultAuthor: WishlistAuthor;
  onClose: () => void;
  onSave: (item: WishlistItem) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const AUTHORS: WishlistAuthor[] = ['kazuhiro', 'yu', 'shared'];
const CATEGORIES: WishlistCategory[] = ['item', 'place', 'food', 'experience', 'other'];

export function WishlistModal({
  open,
  initialItem,
  defaultAuthor,
  onClose,
  onSave,
  onDelete,
}: WishlistModalProps) {
  const [title, setTitle] = useState('');
  const [addedBy, setAddedBy] = useState<WishlistAuthor>(defaultAuthor);
  const [category, setCategory] = useState<WishlistCategory>('item');
  const [ticketType, setTicketType] = useState<WishlistTicketType | undefined>(undefined);
  const [priceEstimate, setPriceEstimate] = useState('');
  const [url, setUrl] = useState('');
  const [memo, setMemo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDeleteOpen(false);
    if (initialItem) {
      setTitle(initialItem.title);
      setAddedBy(initialItem.addedBy);
      setCategory(initialItem.category);
      setTicketType(initialItem.ticketType);
      setPriceEstimate(
        initialItem.priceEstimate ? String(initialItem.priceEstimate) : ''
      );
      setUrl(initialItem.url || '');
      setMemo(initialItem.memo || '');
    } else {
      setTitle('');
      setAddedBy(defaultAuthor);
      setCategory('item');
      setTicketType(undefined);
      setPriceEstimate('');
      setUrl('');
      setMemo('');
    }
  }, [open, initialItem, defaultAuthor]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;

    const parsedPrice = Number(priceEstimate.replace(/[^0-9]/g, ''));
    const validPrice =
      priceEstimate.trim() && Number.isFinite(parsedPrice) && parsedPrice > 0
        ? parsedPrice
        : undefined;

    setSubmitting(true);
    try {
      const now = Date.now();
      const item: WishlistItem = initialItem
        ? {
            ...initialItem,
            title: trimmed,
            addedBy,
            category,
            ticketType,
            priceEstimate: validPrice,
            url: url.trim() || undefined,
            memo: memo.trim() || undefined,
            updatedAt: now,
          }
        : {
            id: `wish-${now}-${Math.random().toString(36).slice(2, 7)}`,
            title: trimmed,
            achieved: false,
            addedBy,
            category,
            ticketType,
            priceEstimate: validPrice,
            url: url.trim() || undefined,
            memo: memo.trim() || undefined,
            createdAt: now,
            updatedAt: now,
          };
      await onSave(item);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initialItem || !onDelete || submitting) return;
    setSubmitting(true);
    try {
      await onDelete(initialItem.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FloatingModal
      open={open}
      onClose={onClose}
      title={initialItem ? 'ウィッシュを編集' : 'ほしい・やりたいを追加'}
      variant="sheet"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* タイトル */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            ほしいもの・やりたいこと
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例：バルミューダのトースター / 京都旅行"
            required
            autoFocus
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3.5 text-lg font-bold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {/* 入れた人 */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            入れた人
          </label>
          <div className="grid grid-cols-3 gap-2">
            {AUTHORS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAddedBy(a)}
                className={`rounded-2xl py-3 text-sm font-extrabold transition ${
                  addedBy === a
                    ? 'bg-slate-900 text-white shadow'
                    : 'bg-slate-900/5 text-slate-700'
                }`}
              >
                {WISHLIST_AUTHOR_META[a].label}
              </button>
            ))}
          </div>
        </div>

        {/* カテゴリ */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            カテゴリ
          </label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                  category === c
                    ? 'bg-slate-900 text-white shadow'
                    : 'bg-slate-900/5 text-slate-700'
                }`}
              >
                {WISHLIST_CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>

        {/* ご褒美・おねだりチケット */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            チケット機能（任意）
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setTicketType(undefined)}
              className={`rounded-2xl py-2.5 text-xs font-extrabold transition ${
                !ticketType
                  ? 'bg-slate-900 text-white shadow'
                  : 'bg-slate-900/5 text-slate-700'
              }`}
            >
              通常ウィッシュ
            </button>
            <button
              type="button"
              onClick={() => setTicketType('reward')}
              className={`flex items-center justify-center gap-1 rounded-2xl py-2.5 text-xs font-extrabold transition ${
                ticketType === 'reward'
                  ? 'bg-amber-500 text-white shadow'
                  : 'bg-amber-500/10 text-amber-800'
              }`}
            >
              <Gift className="h-3.5 w-3.5" />
              ご褒美
            </button>
            <button
              type="button"
              onClick={() => setTicketType('request')}
              className={`flex items-center justify-center gap-1 rounded-2xl py-2.5 text-xs font-extrabold transition ${
                ticketType === 'request'
                  ? 'bg-rose-500 text-white shadow'
                  : 'bg-rose-500/10 text-rose-800'
              }`}
            >
              <Ticket className="h-3.5 w-3.5" />
              おねだり
            </button>
          </div>
        </div>

        {/* 目安金額 */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            目安金額（任意）
          </label>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={priceEstimate}
            onChange={(e) => setPriceEstimate(e.target.value)}
            placeholder="例：15000"
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-bold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {/* 参考URL */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            参考URL（任意）
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {/* メモ */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            メモ（任意）
          </label>
          <textarea
            rows={2}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="色やサイズ、行きたい時期など"
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-slate-900 py-4 text-lg font-extrabold text-white shadow-lg transition active:scale-[0.99] disabled:opacity-50"
          >
            {submitting ? '保存中...' : initialItem ? '変更を保存' : 'ウィッシュに追加'}
          </button>

          {initialItem && onDelete && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500/10 py-3.5 text-base font-extrabold text-rose-700 transition active:scale-[0.99]"
            >
              <Trash2 className="h-5 w-5" />
              <span>削除する</span>
            </button>
          )}
        </div>
      </form>

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="ウィッシュリストの削除"
        description="この項目を削除しますか？削除すると元に戻せません。"
        itemName={initialItem?.title}
        deleting={submitting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          await handleDelete();
        }}
      />
    </FloatingModal>
  );
}
