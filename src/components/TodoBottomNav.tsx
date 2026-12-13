import { CheckCircle2, Circle, ListTodo, Plus } from 'lucide-react';
import { GlassBottomBar, type GlassBottomBarItem } from './BottomGlassNav';
import type { TodoFilterStatus } from '../types/todo';

interface TodoBottomNavProps {
  activeStatus: TodoFilterStatus;
  onSelectStatus: (status: TodoFilterStatus) => void;
  onOpenAdd: () => void;
  activeCount: number;
}

/**
 * ふたりToDo用の下部 Liquid Glass ナビゲーションバー
 */
export function TodoBottomNav({
  activeStatus,
  onSelectStatus,
  onOpenAdd,
  activeCount,
}: TodoBottomNavProps) {
  const items: GlassBottomBarItem[] = [
    {
      id: 'active',
      label: '未完了',
      icon: Circle,
      badge: activeCount > 0 ? activeCount : undefined,
    },
    { id: 'add', label: '追加', icon: Plus },
    { id: 'completed', label: '完了', icon: CheckCircle2 },
    { id: 'all', label: 'すべて', icon: ListTodo },
  ];

  return (
    <GlassBottomBar
      ariaLabel="ToDoナビゲーション"
      items={items}
      activeId={activeStatus}
      onSelect={(id) => {
        if (id === 'add') {
          onOpenAdd();
        } else {
          onSelectStatus(id as TodoFilterStatus);
        }
      }}
    />
  );
}
