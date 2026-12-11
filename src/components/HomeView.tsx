import { ArrowDownLeft, ArrowUpRight, Camera, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { AccountingMode, TransactionRecord } from '../types/accounting';

interface HomeViewProps {
  monthLabel: string;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  records: TransactionRecord[];
  mode: AccountingMode;
  onOpenScan: () => void;
  onOpenPendingList: () => void;
}

const formatYen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;

export function HomeView({
  monthLabel,
  onPrevMonth,
  onNextMonth,
  records,
  mode,
  onOpenScan,
  onOpenPendingList,
}: HomeViewProps) {
  const activeRecords = records.filter((r) => r.status !== 'void');
  const income = activeRecords
    .filter((r) => r.type === 'income')
    .reduce((sum, r) => sum + r.amount, 0);
  const expense = activeRecords
    .filter((r) => r.type === 'expense')
    .reduce((sum, r) => sum + r.amount, 0);
  const netPool = income - expense;

  const pendingCount = activeRecords.filter((r) => r.status === 'pending').length;

  const kazuhiroTotal = activeRecords
    .filter((r) => r.owner === 'kazuhiro')
    .reduce((sum, r) => sum + (r.type === 'income' ? r.amount : -r.amount), 0);
  const yuTotal = activeRecords
    .filter((r) => r.owner === 'yu')
    .reduce((sum, r) => sum + (r.type === 'income' ? r.amount : -r.amount), 0);

  return (
    <div className="space-y-5">
      {/* 月切替バー */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onPrevMonth}
          aria-label="前月"
          className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <div className="text-center">
          <div className="text-2xl font-extrabold tracking-tight text-slate-900">
            {monthLabel}
          </div>
          <div className="text-xs font-bold text-slate-500">
            {mode === 'corporate' ? '合同会社モード' : '確定申告（個人）モード'}
          </div>
        </div>
        <button
          type="button"
          onClick={onNextMonth}
          aria-label="翌月"
          className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      {/* メイン収支カード */}
      <section className="liquid-glass rounded-3xl p-6">
        <div className="text-sm font-bold text-slate-500">今月のプール残高</div>
        <div
          className={`mt-1 text-4xl font-black tracking-tight ${
            netPool >= 0 ? 'text-slate-900' : 'text-rose-600'
          }`}
        >
          {formatYen(netPool)}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-emerald-500/10 p-4">
            <div className="flex items-center gap-1.5 text-sm font-bold text-emerald-700">
              <ArrowDownLeft className="h-4 w-4" />
              収入
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-900">
              {formatYen(income)}
            </div>
          </div>

          <div className="rounded-2xl bg-rose-500/10 p-4">
            <div className="flex items-center gap-1.5 text-sm font-bold text-rose-700">
              <ArrowUpRight className="h-4 w-4" />
              支出
            </div>
            <div className="mt-1 text-2xl font-extrabold text-rose-900">
              {formatYen(expense)}
            </div>
          </div>
        </div>
      </section>

      {/* 確認待ちアラート */}
      {pendingCount > 0 && (
        <button
          type="button"
          onClick={onOpenPendingList}
          className="flex w-full items-center justify-between rounded-3xl bg-amber-500/15 p-5 text-left transition active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-white">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-amber-950">
                確認待ち {pendingCount}件
              </div>
              <div className="text-sm font-medium text-amber-800">
                タップして仕訳を確定
              </div>
            </div>
          </div>
          <ChevronRight className="h-6 w-6 text-amber-800" />
        </button>
      )}

      {/* 大きなスキャンボタン */}
      <button
        type="button"
        onClick={onOpenScan}
        className="flex min-h-[68px] w-full items-center justify-center gap-3 rounded-3xl bg-slate-900 px-6 py-4 text-xl font-extrabold text-white shadow-xl shadow-slate-900/15 transition active:scale-[0.98]"
      >
        <Camera className="h-7 w-7" />
        レシートをスキャン
      </button>

      {/* 帰属別サマリー */}
      <section className="grid grid-cols-2 gap-3">
        <div className="liquid-glass rounded-3xl p-5">
          <div className="text-sm font-bold text-slate-500">かずひろ分</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {formatYen(kazuhiroTotal)}
          </div>
        </div>
        <div className="liquid-glass rounded-3xl p-5">
          <div className="text-sm font-bold text-slate-500">ゆう分</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {formatYen(yuTotal)}
          </div>
        </div>
      </section>
    </div>
  );
}
