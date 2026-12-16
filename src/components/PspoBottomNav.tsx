import { List, Map as MapIcon, Star, Trophy } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';
import type { PspoTab } from '../types/pspo';

interface PspoBottomNavProps {
  activeTab: PspoTab;
  onSelectTab: (tab: PspoTab) => void;
  favoriteCount: number;
}

/**
 * P・SPO 店舗ナビ用の下部 Liquid Glass ナビゲーションバー
 */
export function PspoBottomNav({
  activeTab,
  onSelectTab,
  favoriteCount,
}: PspoBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'map', label: 'マップ', icon: MapIcon },
    { id: 'list', label: '一覧', icon: List },
    {
      id: 'fav',
      label: 'お気に入り',
      icon: Star,
      badge: favoriteCount > 0 ? favoriteCount : undefined,
    },
    { id: 'quiz', label: '検定クイズ', icon: Trophy },
  ];

  return (
    <GlassBottomBar
      ariaLabel="P・SPO 店舗ナビゲーション"
      items={items}
      activeId={activeTab}
      onSelect={(id) => onSelectTab(id as PspoTab)}
    />
  );
}
