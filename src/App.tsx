import { useEffect, useMemo, useState } from 'react';
import { Calculator, Fingerprint, Menu } from 'lucide-react';
import { BottomGlassNav, type AccountingTab } from './components/BottomGlassNav';
import { FloatingModal } from './components/FloatingModal';
import { HomeView } from './components/HomeView';
import { PasskeyHubView } from './components/PasskeyHubView';
import { ScanModal } from './components/ScanModal';
import { SettingsView } from './components/SettingsView';
import { TransactionsView, type TransactionFilter } from './components/TransactionsView';
import {
  fetchSettings,
  fetchTransactions,
  saveSettings,
  saveTransaction,
  updateTransaction,
  uploadReceiptImage,
} from './lib/accountingService';
import { APP_MODULES, DEFAULT_SETTINGS, PREVIEW_TRANSACTIONS } from './lib/defaults';
import { isFirebaseConfigured } from './lib/firebase';
import type { AccountingSettings, AppModuleId, TransactionRecord } from './types/accounting';

export function App() {
  const [activeModule, setActiveModule] = useState<AppModuleId>('accounting');
  const [menuOpen, setMenuOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<AccountingTab>('home');
  const [scanOpen, setScanOpen] = useState(false);
  const [listFilter, setListFilter] = useState<TransactionFilter>('all');

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1-12

  const [records, setRecords] = useState<TransactionRecord[]>(
    isFirebaseConfigured ? [] : PREVIEW_TRANSACTIONS
  );
  const [settings, setSettings] = useState<AccountingSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    void (async () => {
      const [loadedRecords, loadedSettings] = await Promise.all([
        fetchTransactions(),
        fetchSettings(),
      ]);
      setRecords(loadedRecords);
      setSettings(loadedSettings);
    })();
  }, []);

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const monthLabel = `${year}年${month}月`;

  const monthRecords = useMemo(
    () => records.filter((r) => r.date.startsWith(monthKey)),
    [records, monthKey]
  );

  const pendingCount = useMemo(
    () => monthRecords.filter((r) => r.status === 'pending').length,
    [monthRecords]
  );

  const handlePrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleSaveRecord = async (record: TransactionRecord, receiptFile?: File) => {
    let finalRecord = record;
    if (receiptFile && isFirebaseConfigured) {
      const uploaded = await uploadReceiptImage(receiptFile, record.id);
      if (uploaded) {
        finalRecord = {
          ...record,
          receiptUrl: uploaded.url,
          receiptPath: uploaded.path,
        };
      }
    }
    await saveTransaction(finalRecord);
    setRecords((prev) => [finalRecord, ...prev]);
    const [rYear, rMonth] = finalRecord.date.split('-').map(Number);
    if (rYear && rMonth) {
      setYear(rYear);
      setMonth(rMonth);
    }
  };

  const handleConfirmRecord = async (id: string) => {
    await updateTransaction(id, { status: 'confirmed' });
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'confirmed', updatedAt: Date.now() } : r))
    );
  };

  const handleVoidRecord = async (id: string) => {
    await updateTransaction(id, { status: 'void' });
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'void', updatedAt: Date.now() } : r))
    );
  };

  const handleUpdateSettings = async (next: AccountingSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const handleSelectTab = (tab: AccountingTab) => {
    if (tab === 'scan') {
      setScanOpen(true);
      return;
    }
    setActiveTab(tab);
  };

  const currentModuleMeta = APP_MODULES.find((m) => m.id === activeModule);

  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 pb-32 pt-4">
      {/* ヘッダー（ハンバーガーメニュー） */}
      <header className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="機能メニューを開く"
            className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-900 active:scale-95"
          >
            <Menu className="h-6 w-6" />
          </button>
          <div>
            <div className="text-xs font-bold text-slate-500">かずひろ＆ゆうアプリ</div>
            <h1 className="text-xl font-black tracking-tight text-slate-900">
              {currentModuleMeta?.name}
            </h1>
          </div>
        </div>

        {!isFirebaseConfigured && (
          <button
            type="button"
            onClick={() => setActiveModule('passkey_hub')}
            className="rounded-full bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-900"
          >
            プレビュー中
          </button>
        )}
      </header>

      {/* メインコンテンツ */}
      <main>
        {activeModule === 'accounting' ? (
          <>
            {activeTab === 'home' && (
              <HomeView
                monthLabel={monthLabel}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                records={monthRecords}
                mode={settings.mode}
                onOpenScan={() => setScanOpen(true)}
                onOpenPendingList={() => {
                  setListFilter('pending');
                  setActiveTab('list');
                }}
              />
            )}

            {activeTab === 'list' && (
              <TransactionsView
                monthLabel={monthLabel}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                records={monthRecords}
                settings={settings}
                filter={listFilter}
                onChangeFilter={setListFilter}
                onConfirmRecord={handleConfirmRecord}
                onVoidRecord={handleVoidRecord}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                records={monthRecords}
                monthKey={monthKey}
                onUpdateSettings={handleUpdateSettings}
              />
            )}
          </>
        ) : (
          <PasskeyHubView />
        )}
      </main>

      {/* 下部 Liquid Glass 透過ナビゲーション */}
      {activeModule === 'accounting' && (
        <BottomGlassNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          pendingCount={pendingCount}
        />
      )}

      {/* レシートスキャンモーダル */}
      <ScanModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        settings={settings}
        onSave={handleSaveRecord}
      />

      {/* ハンバーガーメニュー（機能切替ドロワー：ESC・背景クリックで閉じる） */}
      <FloatingModal
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="機能を選ぶ"
        variant="drawer"
      >
        <div className="space-y-3">
          {APP_MODULES.map((mod) => {
            const isSelected = activeModule === mod.id;
            const Icon = mod.id === 'accounting' ? Calculator : Fingerprint;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  setActiveModule(mod.id);
                  setMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3.5 rounded-2xl p-4 text-left transition active:scale-[0.98] ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-lg'
                    : 'bg-white/70 text-slate-900 hover:bg-white'
                }`}
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                    isSelected ? 'bg-white/15' : 'bg-slate-900/5'
                  }`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-extrabold">{mod.name}</span>
                    {mod.badge && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-900/10 text-slate-600'
                        }`}
                      >
                        {mod.badge}
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-0.5 text-xs font-bold ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {mod.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </FloatingModal>
    </div>
  );
}

export default App;
