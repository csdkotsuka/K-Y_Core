import { ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';

interface CalendarBottomNavProps {
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onOpenAdd: () => void;
  onRefresh: () => void;
}

export function CalendarBottomNav({
  onPrevMonth,
  onNextMonth,
  onOpenAdd,
  onRefresh,
}: CalendarBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'prev', label: '前月', icon: ChevronLeft },
    { id: 'add', label: '予定追加', icon: Plus },
    { id: 'refresh', label: '更新', icon: RefreshCw },
    { id: 'next', label: '翌月', icon: ChevronRight },
  ];

  return (
    <GlassBottomBar
      ariaLabel="カレンダーナビゲーション"
      items={items}
      activeId="add"
      onSelect={(id) => {
        if (id === 'prev') onPrevMonth();
        else if (id === 'next') onNextMonth();
        else if (id === 'add') onOpenAdd();
        else if (id === 'refresh') onRefresh();
      }}
    />
  );
}
