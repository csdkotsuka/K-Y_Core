import { Folder, HelpCircle, Keyboard, LayoutGrid, Smartphone } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';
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
  const items: GlassBottomBarItem[] = [
    { id: 'all', label: 'すべて', icon: LayoutGrid },
    { id: 'folders', label: 'フォルダ', icon: Folder },
    { id: 'shortcuts', label: 'キー', icon: Keyboard },
    { id: 'iphone', label: 'iPhone', icon: Smartphone },
    { id: 'faq', label: 'Q&A', icon: HelpCircle },
  ];

  return (
    <GlassBottomBar
      ariaLabel="ガイドナビゲーション"
      items={items}
      activeId={activeCategory}
      onSelect={(id) => onSelectCategory(id as GuideCategory)}
    />
  );
}
