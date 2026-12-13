import { Bell, MessageCircle } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';

export type MessagesTab = 'chat' | 'settings';

interface MessagesBottomNavProps {
  activeTab: MessagesTab;
  onSelectTab: (tab: MessagesTab) => void;
}

export function MessagesBottomNav({
  activeTab,
  onSelectTab,
}: MessagesBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    { id: 'chat', label: 'トーク', icon: MessageCircle },
    { id: 'settings', label: '通知設定', icon: Bell },
  ];

  return (
    <GlassBottomBar
      ariaLabel="メッセージナビゲーション"
      items={items}
      activeId={activeTab}
      onSelect={(id) => onSelectTab(id as MessagesTab)}
    />
  );
}
