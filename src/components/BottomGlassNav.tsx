import { createPortal } from 'react-dom';
import { Camera, Home, List, Settings, type LucideIcon } from 'lucide-react';

export type AccountingTab = 'home' | 'scan' | 'list' | 'settings';

export interface GlassBottomBarItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  spinning?: boolean;
  disabled?: boolean;
}

interface GlassBottomBarProps {
  ariaLabel: string;
  items: GlassBottomBarItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
}

/**
 * 共通の下部 Liquid Glass 透過ナビゲーションバー（デフォルト仕様）
 */
export function GlassBottomBar({
  ariaLabel,
  items,
  activeId,
  onSelect,
}: GlassBottomBarProps) {
  const nav = (
    <nav
      aria-label={ariaLabel}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-[#f4f7fb]/90 via-[#f4f7fb]/55 to-transparent px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3 [transform:translate3d(0,0,0)] sm:px-6 print:hidden"
    >
      <div className="liquid-glass-bar pointer-events-auto flex w-full max-w-4xl items-center justify-between gap-1 rounded-[28px] p-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              onClick={() => onSelect(item.id)}
              className={`relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-2 transition-all active:scale-95 disabled:opacity-60 ${
                isActive
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'text-slate-700 hover:bg-slate-900/5'
              }`}
            >
              <Icon
                className={`h-6 w-6 ${item.spinning ? 'animate-spin' : ''}`}
                strokeWidth={isActive ? 2.4 : 2}
              />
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

  return typeof document !== 'undefined' ? createPortal(nav, document.body) : nav;
}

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
  const items: GlassBottomBarItem[] = [
    { id: 'home', label: 'ホーム', icon: Home },
    { id: 'scan', label: 'スキャン', icon: Camera },
    {
      id: 'list',
      label: '明細',
      icon: List,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: 'settings', label: '設定', icon: Settings },
  ];

  return (
    <GlassBottomBar
      ariaLabel="メインナビゲーション"
      items={items}
      activeId={activeTab}
      onSelect={(id) => onSelectTab(id as AccountingTab)}
    />
  );
}
