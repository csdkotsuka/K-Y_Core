import { CheckCircle2, Circle, ListTodo, Plus } from 'lucide-react';
import type { TodoFilterStatus } from '../types/todo';

export type TodoNavTab = TodoFilterStatus | 'add';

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
  const items: Array<{
    id: TodoNavTab;
    label: string;
    icon: typeof Circle;
    badge?: number;
  }> = [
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
    <nav
      aria-label="ToDoナビゲーション"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div className="liquid-glass-bar pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-[28px] p-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isAdd = item.id === 'add';
          const isActive = !isAdd && activeStatus === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (isAdd) {
                  onOpenAdd();
                } else {
                  onSelectStatus(item.id as TodoFilterStatus);
                }
              }}
              className={`relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-2 transition-all active:scale-95 ${
                isActive
                  ? 'bg-slate-900 text-white shadow-md'
                  : isAdd
                    ? 'bg-sky-500/15 text-sky-900 hover:bg-sky-500/25'
                    : 'text-slate-700 hover:bg-slate-900/5'
              }`}
            >
              <Icon className="h-6 w-6" strokeWidth={isActive || isAdd ? 2.4 : 2} />
              <span className="text-xs font-bold tracking-wide">{item.label}</span>
              {item.badge !== undefined && (
                <span className="absolute right-2.5 top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sky-500 px-1.5 text-[11px] font-bold text-white shadow">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
