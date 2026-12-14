import { ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';
import type { CalendarViewMode } from './CalendarView';

interface CalendarBottomNavProps {
  viewMode: CalendarViewMode;
  loading?: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpenAdd: () => void;
  onRefresh: () => void;
}

export function CalendarBottomNav({
  viewMode,
  loading = false,
  onPrev,
  onNext,
  onOpenAdd,
  onRefresh,
}: CalendarBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'prev', label: viewMode === 'week' ? '前週' : '前月', icon: ChevronLeft },
    { id: 'add', label: '予定追加', icon: Plus },
    {
      id: 'refresh',
      label: loading ? '同期中' : '更新',
      icon: RefreshCw,
      spinning: loading,
      disabled: loading,
    },
    { id: 'next', label: viewMode === 'week' ? '翌週' : '翌月', icon: ChevronRight },
  ];

  return (
    <GlassBottomBar
      ariaLabel="カレンダーナビゲーション"
      items={items}
      activeId="add"
      onSelect={(id) => {
        if (id === 'prev') onPrev();
        else if (id === 'next') onNext();
        else if (id === 'add') onOpenAdd();
        else if (id === 'refresh') onRefresh();
      }}
    />
  );
}
