import { Calendar, Images, Plus } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';

export type AlbumFilter = 'all' | 'with_event';

interface AlbumBottomNavProps {
  filter: AlbumFilter;
  onChangeFilter: (filter: AlbumFilter) => void;
  onOpenUpload: () => void;
  totalCount: number;
}

export function AlbumBottomNav({
  filter,
  onChangeFilter,
  onOpenUpload,
  totalCount,
}: AlbumBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    {
      id: 'all',
      label: 'すべて',
      icon: Images,
      badge: totalCount > 0 ? totalCount : undefined,
    },
    { id: 'add', label: '写真追加', icon: Plus },
    { id: 'with_event', label: '予定あり', icon: Calendar },
  ];

  return (
    <GlassBottomBar
      ariaLabel="アルバムナビゲーション"
      items={items}
      activeId={filter}
      onSelect={(id) => {
        if (id === 'add') {
          onOpenUpload();
        } else {
          onChangeFilter(id as AlbumFilter);
        }
      }}
    />
  );
}
