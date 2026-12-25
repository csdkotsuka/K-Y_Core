import { CalendarCheck, Camera, ChevronLeft, ChevronRight } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';

interface MealBottomNavProps {
  isToday: boolean;
  onPrevDay: () => void;
  onToday: () => void;
  onNextDay: () => void;
  onOpenScan: () => void;
}

export function MealBottomNav({
  isToday,
  onPrevDay,
  onToday,
  onNextDay,
  onOpenScan,
}: MealBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'prev', label: '前日', icon: ChevronLeft },
    { id: 'scan', label: '写真で記録', icon: Camera },
    { id: 'today', label: '今日', icon: CalendarCheck },
    { id: 'next', label: '翌日', icon: ChevronRight },
  ];

  return (
    <GlassBottomBar
      ariaLabel="食事ログナビゲーション"
      items={items}
      activeId={isToday ? 'scan' : 'today'}
      onSelect={(id) => {
        if (id === 'prev') onPrevDay();
        else if (id === 'scan') onOpenScan();
        else if (id === 'today') onToday();
        else if (id === 'next') onNextDay();
      }}
    />
  );
}
