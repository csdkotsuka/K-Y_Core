import { ClipboardCheck, Clapperboard, Gem, GitBranch, Sprout } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';
import type { ConsultingTab } from '../types/consulting';

interface ConsultingBottomNavProps {
  activeTab: ConsultingTab;
  onSelectTab: (tab: ConsultingTab) => void;
  adoptedReelsCount?: number;
}

export function ConsultingBottomNav({
  activeTab,
  onSelectTab,
  adoptedReelsCount = 0,
}: ConsultingBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'coaching', label: '実践', icon: Sprout },
    { id: 'product', label: '商品', icon: Gem },
    { id: 'bizcheck', label: '診断', icon: ClipboardCheck },
    { id: 'flowcheck', label: '導線', icon: GitBranch },
    {
      id: 'reels',
      label: 'リール',
      icon: Clapperboard,
      badge: adoptedReelsCount > 0 ? adoptedReelsCount : undefined,
    },
  ];

  return (
    <GlassBottomBar
      ariaLabel="実践スタジオナビゲーション"
      items={items}
      activeId={activeTab}
      onSelect={(id) => onSelectTab(id as ConsultingTab)}
    />
  );
}
