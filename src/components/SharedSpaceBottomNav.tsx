import { FileText, FolderOpen, Link2, Plus } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';
import type { SharedItemFilterType } from '../types/sharedSpace';

interface SharedSpaceBottomNavProps {
  activeType: SharedItemFilterType;
  onSelectType: (type: SharedItemFilterType) => void;
  onOpenAdd: () => void;
  totalCount: number;
}

export function SharedSpaceBottomNav({
  activeType,
  onSelectType,
  onOpenAdd,
  totalCount,
}: SharedSpaceBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    {
      id: 'all',
      label: 'すべて',
      icon: FolderOpen,
      badge: totalCount > 0 ? totalCount : undefined,
    },
    { id: 'add', label: '追加', icon: Plus },
    { id: 'file', label: 'ファイル', icon: FileText },
    { id: 'text_link', label: 'メモ・URL', icon: Link2 },
  ];

  return (
    <GlassBottomBar
      ariaLabel="共有スペースナビゲーション"
      items={items}
      activeId={activeType}
      onSelect={(id) => {
        if (id === 'add') {
          onOpenAdd();
        } else {
          onSelectType(id as SharedItemFilterType);
        }
      }}
    />
  );
}
