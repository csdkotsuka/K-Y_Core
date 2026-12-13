import { CheckCircle2, Heart, ListChecks, Plus } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';
import type { WishlistFilterStatus } from '../types/wishlist';

interface WishlistBottomNavProps {
  activeStatus: WishlistFilterStatus;
  onSelectStatus: (status: WishlistFilterStatus) => void;
  onOpenAdd: () => void;
  wantCount: number;
}

export function WishlistBottomNav({
  activeStatus,
  onSelectStatus,
  onOpenAdd,
  wantCount,
}: WishlistBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    {
      id: 'want',
      label: 'ほしい',
      icon: Heart,
      badge: wantCount > 0 ? wantCount : undefined,
    },
    { id: 'add', label: '追加', icon: Plus },
    { id: 'achieved', label: '叶った', icon: CheckCircle2 },
    { id: 'all', label: 'すべて', icon: ListChecks },
  ];

  return (
    <GlassBottomBar
      ariaLabel="ウィッシュリストナビゲーション"
      items={items}
      activeId={activeStatus}
      onSelect={(id) => {
        if (id === 'add') {
          onOpenAdd();
        } else {
          onSelectStatus(id as WishlistFilterStatus);
        }
      }}
    />
  );
}
