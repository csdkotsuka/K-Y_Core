import { Folder, HelpCircle, Keyboard, LayoutGrid, Smartphone } from 'lucide-react';
import type { GuideCategory } from '../lib/guideData';

interface GuideBottomNavProps {
  activeCategory: GuideCategory;
  onSelectCategory: (category: GuideCategory) => void;
}

/**
 * Mac & iPhoneガイド用の下部 Liquid Glass ナビゲーションバー
 */
export function GuideBottomNav({
  activeCategory,
  onSelectCategory,
}: GuideBottomNavProps) {
  const items: Array<{
    id: GuideCategory;
    label: string;
    icon: typeof LayoutGrid;
  }> = [
    { id: 'all', label: 'すべて', icon: LayoutGrid },
    { id: 'folders', label: 'フォルダ', icon: Folder },
    { id: 'shortcuts', label: 'キー', icon: Keyboard },
    { id: 'iphone', label: 'iPhone', icon: Smartphone },
    { id: 'faq', label: 'Q&A', icon: HelpCircle },
  ];

  return (
    <nav
      aria-label="ガイドナビゲーション"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div className="liquid-glass-bar pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-[28px] p-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeCategory === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectCategory(item.id)}
              className={`flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-1 transition-all active:scale-95 ${
                isActive
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'text-slate-700 hover:bg-slate-900/5'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 2} />
              <span className="text-[11px] font-bold tracking-wide">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
