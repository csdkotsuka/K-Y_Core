import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Download, History, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { AccountingMode, AccountingSettings, TransactionRecord } from '../types/accounting';
import { exportTransactionsToCsv } from '../lib/accountingService';
import { fetchChangelog, type ChangelogItem } from '../lib/changelogService';

interface SettingsViewProps {
  settings: AccountingSettings;
  records: TransactionRecord[];
  monthKey: string;
  onUpdateSettings: (next: AccountingSettings) => Promise<void>;
}

export function SettingsView({
  settings,
  records,
  monthKey,
  onUpdateSettings,
}: SettingsViewProps) {
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState<'expense' | 'income'>('expense');
  const [newTaxLabel, setNewTaxLabel] = useState('');
  const [newTaxRate, setNewTaxRate] = useState('');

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

  const handleModeChange = (mode: AccountingMode) => {
    void onUpdateSettings({ ...settings, mode });
  };

  const handleAddCategory = () => {
    if (!newCatName.trim()) return;
    const nextCat = {
      id: `cat_${Date.now()}`,
      name: newCatName.trim(),
      type: newCatType,
      personalAccount: newCatName.trim(),
      corporateAccount: newCatName.trim(),
      color: '#64748b',
    };
    void onUpdateSettings({
      ...settings,
      categories: [...settings.categories, nextCat],
    });
    setNewCatName('');
  };

  const handleAddTaxRate = () => {
    const rate = Number(newTaxRate);
    if (!newTaxLabel.trim() || !Number.isFinite(rate) || rate < 0) return;
    void onUpdateSettings({
      ...settings,
      taxRates: [
        ...settings.taxRates,
        { id: `tax_${Date.now()}`, label: newTaxLabel.trim(), rate },
      ],
    });
    setNewTaxLabel('');
    setNewTaxRate('');
  };

  return (
    <div className="space-y-5">
      {/* 会計モード切替 */}
      <section className="liquid-glass rounded-3xl p-5">
        <h2 className="text-lg font-extrabold text-slate-900">会計モード</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-slate-900/5 p-1.5">
          <button
            type="button"
            onClick={() => handleModeChange('personal')}
            className={`min-h-[52px] rounded-xl text-base font-extrabold transition ${
              settings.mode === 'personal'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            確定申告（個人）
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('corporate')}
            className={`min-h-[52px] rounded-xl text-base font-extrabold transition ${
              settings.mode === 'corporate'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            合同会社（法人）
          </button>
        </div>
      </section>

      {/* CSV エクスポート */}
      <section className="liquid-glass rounded-3xl p-5">
        <h2 className="text-lg font-extrabold text-slate-900">確定申告・法人用CSV</h2>
        <div className="mt-3 grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={() =>
              exportTransactionsToCsv(records, settings, `ky_accounting_${monthKey}_all.csv`)
            }
            className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-slate-900 text-base font-extrabold text-white active:scale-[0.98]"
          >
            <Download className="h-5 w-5" />
            全体CSVを書き出す
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                exportTransactionsToCsv(
                  records.filter((r) => r.owner === 'kazuhiro' || r.owner === 'shared'),
                  settings,
                  `ky_kazuhiro_${monthKey}.csv`
                )
              }
              className="min-h-[50px] rounded-2xl bg-slate-900/10 text-sm font-extrabold text-slate-900 active:scale-95"
            >
              かずひろ用CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportTransactionsToCsv(
                  records.filter((r) => r.owner === 'yu' || r.owner === 'shared'),
                  settings,
                  `ky_yu_${monthKey}.csv`
                )
              }
              className="min-h-[50px] rounded-2xl bg-slate-900/10 text-sm font-extrabold text-slate-900 active:scale-95"
            >
              ゆう用CSV
            </button>
          </div>
        </div>
      </section>

      {/* 税率設定 */}
      <section className="liquid-glass rounded-3xl p-5">
        <h2 className="text-lg font-extrabold text-slate-900">税率設定</h2>
        <div className="mt-3 space-y-2">
          {settings.taxRates.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between rounded-2xl bg-white/70 px-4 py-3"
            >
              <span className="text-base font-bold text-slate-900">
                {t.label}（{t.rate}%）
              </span>
              {settings.taxRates.length > 1 && (
                <button
                  type="button"
                  aria-label="削除"
                  onClick={() =>
                    void onUpdateSettings({
                      ...settings,
                      taxRates: settings.taxRates.filter((item) => item.id !== t.id),
                    })
                  }
                  className="p-2 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            placeholder="名称 (例: 8%)"
            value={newTaxLabel}
            onChange={(e) => setNewTaxLabel(e.target.value)}
            className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white/80 px-3 py-3 text-base font-bold outline-none"
          />
          <input
            type="number"
            placeholder="%"
            value={newTaxRate}
            onChange={(e) => setNewTaxRate(e.target.value)}
            className="w-20 rounded-2xl border border-slate-200 bg-white/80 px-3 py-3 text-base font-bold outline-none"
          />
          <button
            type="button"
            onClick={handleAddTaxRate}
            aria-label="税率追加"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>
      </section>

      {/* 明細区分（カテゴリ）設定 */}
      <section className="liquid-glass rounded-3xl p-5">
        <h2 className="text-lg font-extrabold text-slate-900">明細区分</h2>
        <div className="mt-3 space-y-2">
          {settings.categories.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-2xl bg-white/70 px-4 py-3"
            >
              <div>
                <div className="text-base font-bold text-slate-900">{c.name}</div>
                <div className="text-xs font-bold text-slate-500">
                  {c.type === 'income' ? '収入' : '支出'} • 科目:{' '}
                  {settings.mode === 'corporate' ? c.corporateAccount : c.personalAccount}
                </div>
              </div>
              <button
                type="button"
                aria-label="削除"
                onClick={() =>
                  void onUpdateSettings({
                    ...settings,
                    categories: settings.categories.filter((item) => item.id !== c.id),
                  })
                }
                className="p-2 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <select
            value={newCatType}
            onChange={(e) => setNewCatType(e.target.value as 'expense' | 'income')}
            className="rounded-2xl border border-slate-200 bg-white/80 px-3 py-3 text-base font-bold outline-none"
          >
            <option value="expense">支出</option>
            <option value="income">収入</option>
          </select>
          <input
            type="text"
            placeholder="新しい区分名"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white/80 px-3 py-3 text-base font-bold outline-none"
          />
          <button
            type="button"
            onClick={handleAddCategory}
            aria-label="区分追加"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>
      </section>

      {/* 更新履歴 */}
      <section className="liquid-glass rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-extrabold text-slate-900">更新履歴</h2>
            {changelogSource !== 'none' && (
              <span className="rounded-full bg-slate-900/5 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-600">
                {changelogSource === 'github' ? 'GitHub同期' : 'ビルド履歴'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadChangelog()}
            disabled={changelogLoading}
            aria-label="更新履歴を再読み込み"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/5 text-slate-600 transition active:scale-95 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${changelogLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="mt-3 space-y-2">
          {changelogLoading && changelog.length === 0 ? (
            <div className="rounded-2xl bg-white/70 px-4 py-4 text-sm font-bold text-slate-500">
              更新履歴を読み込み中...
            </div>
          ) : changelog.length === 0 ? (
            <div className="rounded-2xl bg-white/70 px-4 py-4 text-sm font-bold text-slate-500">
              更新履歴を取得できませんでした。
            </div>
          ) : (
            (showAllChangelog ? changelog : changelog.slice(0, 6)).map((item) => (
              <div
                key={`${item.sha}-${item.date}`}
                className="rounded-2xl bg-white/70 px-4 py-3"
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
    </div>
  );
}
