import { useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Pencil, Receipt, Trash2 } from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { OWNER_LABELS, SOURCE_LABELS } from '../lib/defaults';
import type { AccountingSettings, OwnerType, TransactionRecord } from '../types/accounting';

export type TransactionFilter = 'all' | 'pending' | OwnerType;

interface TransactionsViewProps {
  monthLabel: string;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  records: TransactionRecord[];
  settings: AccountingSettings;
  filter: TransactionFilter;
  onChangeFilter: (f: TransactionFilter) => void;
  onEditRecord: (record: TransactionRecord) => void;
  onConfirmRecord: (id: string) => Promise<void>;
  onVoidRecord: (id: string) => Promise<void>;
}

const formatYen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;

export function TransactionsView({
  monthLabel,
  onPrevMonth,
  onNextMonth,
  records,
  settings,
  filter,
  onChangeFilter,
  onEditRecord,
  onConfirmRecord,
  onVoidRecord,
}: TransactionsViewProps) {
  const [selected, setSelected] = useState<TransactionRecord | null>(null);
  const categoryMap = new Map(settings.categories.map((c) => [c.id, c]));

  const filtered = records.filter((r) => {
    if (r.status === 'void') return false;
    if (filter === 'all') return true;
    if (filter === 'pending') return r.status === 'pending';
    return r.owner === filter;
  });

  const filterChips: Array<{ id: TransactionFilter; label: string }> = [
    { id: 'all', label: 'すべて' },
    { id: 'pending', label: '要確認' },
    { id: 'shared', label: '共通' },
    { id: 'kazuhiro', label: 'かずひろ' },
    { id: 'yu', label: 'ゆう' },
  ];

  return (
    <div className="space-y-4">
      {/* 月切替 */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onPrevMonth}
          aria-label="前月"
          className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <div className="text-2xl font-extrabold text-slate-900">{monthLabel}</div>
        <button
          type="button"
          onClick={onNextMonth}
          aria-label="翌月"
          className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      {/* フィルター */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filterChips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => onChangeFilter(chip.id)}
            className={`min-h-[44px] shrink-0 rounded-2xl px-4 text-sm font-extrabold transition active:scale-95 ${
              filter === chip.id
                ? 'bg-slate-900 text-white shadow'
                : 'liquid-glass-pill text-slate-700'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* 明細リスト */}
      {filtered.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-10 text-center">
          <Receipt className="mx-auto h-10 w-10 text-slate-400" />
          <div className="mt-3 text-lg font-bold text-slate-600">明細がありません</div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const cat = categoryMap.get(item.categoryId);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="liquid-glass flex w-full items-center justify-between rounded-3xl p-4 text-left transition active:scale-[0.99]"
              >
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-lg font-extrabold text-slate-900">
                      {item.title}
                    </span>
                    {item.status === 'pending' && (
                      <span className="shrink-0 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                        要確認
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
                    <span>{item.date}</span>
                    <span>•</span>
                    <span>{cat?.name ?? '未分類'}</span>
                    <span>•</span>
                    <span>{OWNER_LABELS[item.owner]}</span>
                    <span>•</span>
                    <span>{item.taxRate}%</span>
                  </div>
                </div>
                <div
                  className={`shrink-0 text-xl font-black ${
                    item.type === 'income' ? 'text-emerald-600' : 'text-slate-900'
                  }`}
                >
                  {item.type === 'income' ? '+' : '-'}
                  {formatYen(item.amount)}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 個別明細モーダル（ESC・背景クリックで閉じる） */}
      <FloatingModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="明細の詳細"
        variant="sheet"
      >
        {selected && (
          <div className="space-y-5">
            <div>
              <div className="text-sm font-bold text-slate-500">{selected.date}</div>
              <div className="mt-1 text-2xl font-black text-slate-900">{selected.title}</div>
              <div
                className={`mt-2 text-3xl font-black ${
                  selected.type === 'income' ? 'text-emerald-600' : 'text-slate-900'
                }`}
              >
                {selected.type === 'income' ? '+' : '-'}
                {formatYen(selected.amount)}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-900/5 p-4 text-sm font-bold">
              <div>
                <div className="text-xs text-slate-500">区分 / 科目</div>
                <div className="mt-0.5 text-base text-slate-900">
                  {categoryMap.get(selected.categoryId)?.name ?? '未分類'}（
                  {settings.mode === 'corporate'
                    ? categoryMap.get(selected.categoryId)?.corporateAccount
                    : categoryMap.get(selected.categoryId)?.personalAccount}
                  ）
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">税率 / インボイス</div>
                <div className="mt-0.5 text-base text-slate-900">
                  {selected.taxRate}% / {selected.isQualifiedInvoice ? '適格' : '対象外'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">帰属</div>
                <div className="mt-0.5 text-base text-slate-900">
                  {OWNER_LABELS[selected.owner]}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">資金元</div>
                <div className="mt-0.5 text-base text-slate-900">
                  {SOURCE_LABELS[selected.paymentSource]}
                </div>
              </div>
            </div>

            {selected.memo && (
              <div className="rounded-2xl bg-slate-900/5 p-4 text-sm font-bold">
                <div className="text-xs text-slate-500">備考</div>
                <div className="mt-1 whitespace-pre-wrap text-slate-900">
                  {selected.memo}
                </div>
              </div>
            )}

            {selected.receiptUrl && (
              <img
                src={selected.receiptUrl}
                alt="証憑画像"
                className="max-h-60 w-full rounded-2xl border border-slate-200 object-contain"
              />
            )}

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = selected;
                  setSelected(null);
                  onEditRecord(target);
                }}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-base font-extrabold text-white active:scale-[0.98]"
              >
                <Pencil className="h-5 w-5" />
                この明細を編集する
              </button>

              {selected.status === 'pending' && (
                <button
                  type="button"
                  onClick={async () => {
                    await onConfirmRecord(selected.id);
                    setSelected(null);
                  }}
                  className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-lg font-extrabold text-white active:scale-[0.98]"
                >
                  <CheckCircle2 className="h-6 w-6" />
                  この仕訳を確定する
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await onVoidRecord(selected.id);
                  setSelected(null);
                }}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-rose-500/10 text-base font-extrabold text-rose-700 active:scale-[0.98]"
              >
                <Trash2 className="h-5 w-5" />
                取消（履歴を残して非表示）
              </button>
            </div>
          </div>
        )}
      </FloatingModal>
    </div>
  );
}
