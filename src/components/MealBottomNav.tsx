import {
  BarChart3,
  CalendarDays,
  Camera,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';
import type { MealTab } from '../types/meal';

interface MealBottomNavProps {
  activeTab: MealTab;
  onSelectTab: (tab: MealTab) => void;
  onOpenScan: () => void;
}

export function MealBottomNav({
  activeTab,
  onSelectTab,
  onOpenScan,
}: MealBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'logs', label: '記録', icon: Utensils },
    { id: 'calendar', label: '月間', icon: CalendarDays },
    { id: 'scan', label: '撮る', icon: Camera },
    { id: 'charts', label: '推移', icon: BarChart3 },
    { id: 'review', label: 'AI講評', icon: Sparkles },
  ];

  return (
    <GlassBottomBar
      ariaLabel="食事ログナビゲーション"
      items={items}
      activeId={activeTab}
      onSelect={(id) => {
        if (id === 'scan') {
          onOpenScan();
        } else {
          onSelectTab(id as MealTab);
        }
      }}
    />
  );
}
