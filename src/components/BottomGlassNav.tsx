import { Camera, Home, List, Settings } from 'lucide-react';

export type AccountingTab = 'home' | 'scan' | 'list' | 'settings';

interface BottomGlassNavProps {
  activeTab: AccountingTab;
  onSelectTab: (tab: AccountingTab) => void;
  pendingCount: number;
}

export function BottomGlassNav({
  activeTab,
  onSelectTab,
  pendingCount,
}: BottomGlassNavProps) {
  const items: Array<{
    id: AccountingTab;
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'home', label: 'ホーム', icon: Home },
    { id: 'scan', label: 'スキャン', icon: Camera },
    { id: 'list', label: '明細', icon: List, badge: pendingCount > 0 ? pendingCount : undefined },
    { id: 'settings', label: '設定', icon: Settings },
  ];

  return (
    <nav
      aria-label="メインナビゲーション"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div className="liquid-glass-bar pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-[28px] p-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-2 transition-all active:scale-95 ${
                isActive
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'text-slate-700 hover:bg-slate-900/5'
              }`}
            >
              <Icon className="h-6 w-6" strokeWidth={isActive ? 2.4 : 2} />
              <span className="text-xs font-bold tracking-wide">{item.label}</span>
              {item.badge !== undefined && (
                <span className="absolute right-2.5 top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white shadow">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
