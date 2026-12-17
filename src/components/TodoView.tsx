import { useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { TODO_ASSIGNEE_LABELS } from '../lib/defaults';
import type { TodoAssignee, TodoFilterStatus, TodoItem } from '../types/todo';

export type AssigneeFilter = 'all' | TodoAssignee;

interface TodoViewProps {
  items: TodoItem[];
  statusFilter: TodoFilterStatus;
  onChangeStatusFilter: (status: TodoFilterStatus) => void;
  assigneeFilter: AssigneeFilter;
  onChangeAssigneeFilter: (filter: AssigneeFilter) => void;
  onToggleComplete: (item: TodoItem) => Promise<void>;
  onOpenAdd: () => void;
  onOpenEdit: (item: TodoItem) => void;
}

const ASSIGNEE_FILTERS: Array<{ id: AssigneeFilter; label: string }> = [
  { id: 'all', label: '全員' },
  { id: 'shared', label: 'ふたり' },
  { id: 'kazuhiro', label: 'かずひろ' },
  { id: 'yu', label: 'ゆう' },
];

/**
 * ふたりで共有するToDoリスト画面
 */
export function TodoView({
  items,
  statusFilter,
  onChangeStatusFilter,
  assigneeFilter,
  onChangeAssigneeFilter,
  onToggleComplete,
  onOpenAdd,
  onOpenEdit,
}: TodoViewProps) {
  const [showCompletedBottom, setShowCompletedBottom] = useState(false);
  const activeCount = items.filter((i) => !i.completed).length;
  const completedCount = items.filter((i) => i.completed).length;

  const activeItems = items
    .filter((item) => {
      if (item.completed) return false;
      if (assigneeFilter !== 'all' && item.assignee !== assigneeFilter) return false;
      return true;
    })
    .sort((a, b) => {
      const priorityRank = { high: 0, normal: 1, low: 2 };
      if (priorityRank[a.priority] !== priorityRank[b.priority]) {
        return priorityRank[a.priority] - priorityRank[b.priority];
      }
      return b.createdAt - a.createdAt;
    });

  const completedItems = items
    .filter((item) => {
      if (!item.completed) return false;
      if (assigneeFilter !== 'all' && item.assignee !== assigneeFilter) return false;
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  const renderTodoItem = (item: TodoItem) => (
    <li
      key={item.id}
      className={`liquid-glass flex items-start gap-3.5 rounded-3xl p-4 transition ${
        item.completed ? 'opacity-65' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onToggleComplete(item)}
        aria-label={item.completed ? '未完了に戻す' : '完了にする'}
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90 ${
          item.completed
            ? 'border-emerald-500 bg-emerald-500 text-white'
            : 'border-slate-300 bg-white/80 text-transparent hover:border-slate-500'
        }`}
      >
        <Check className="h-5 w-5" strokeWidth={3} />
      </button>

      <button
        type="button"
        onClick={() => onOpenEdit(item)}
        className="min-w-0 flex-1 text-left"
      >
        <div
          className={`text-lg font-extrabold leading-snug ${
            item.completed ? 'text-slate-500 line-through' : 'text-slate-900'
          }`}
        >
          {item.title}
        </div>

        {item.memo && (
          <p className="mt-1 line-clamp-2 text-sm font-medium text-slate-600">
            {item.memo}
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-900/8 px-2.5 py-1 text-xs font-extrabold text-slate-700">
            {TODO_ASSIGNEE_LABELS[item.assignee]}
          </span>

          {item.priority === 'high' && !item.completed && (
            <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-extrabold text-rose-700">
              優先・高
            </span>
          )}

          {item.dueDate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/12 px-2.5 py-1 text-xs font-extrabold text-sky-800">
              <Calendar className="h-3.5 w-3.5" />
              {item.dueDate}
            </span>
          )}
        </div>
      </button>
    </li>
  );

  return (
    <div className="space-y-4">
      {/* サマリーカード */}
      <section className="liquid-glass rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-500">
              {statusFilter === 'completed'
                ? '完了したタスク'
                : statusFilter === 'all'
                  ? 'すべてのタスク'
                  : '残りのタスク'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-black tracking-tight text-slate-900">
                {statusFilter === 'completed'
                  ? completedCount
                  : statusFilter === 'all'
                    ? items.length
                    : activeCount}
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeStatusFilter(statusFilter === 'completed' ? 'active' : 'completed')
                }
                className="text-base font-bold text-slate-500 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-800"
              >
                {statusFilter === 'completed'
                  ? `件（未完了 ${activeCount}件）`
                  : `件（完了 ${completedCount}件）`}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdd}
            className="flex h-13 items-center gap-1.5 rounded-2xl bg-slate-900 px-4 text-base font-extrabold text-white shadow-md transition active:scale-95"
          >
            <Plus className="h-5 w-5" strokeWidth={2.5} />
            <span>追加</span>
          </button>
        </div>

        {/* 状態タブ（未完了 / 完了 / すべて） */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-900/5 p-1">
          {(
            [
              { id: 'active', label: '未完了', count: activeCount },
              { id: 'completed', label: '完了', count: completedCount },
              { id: 'all', label: 'すべて', count: items.length },
            ] as const
          ).map((tab) => {
            const selected = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeStatusFilter(tab.id)}
                className={`rounded-xl py-2 text-xs font-extrabold transition active:scale-95 ${
                  selected
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        {/* 担当フィルタ */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5">
          {ASSIGNEE_FILTERS.map((f) => {
            const selected = assigneeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeAssigneeFilter(f.id)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-extrabold transition active:scale-95 ${
                  selected
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white/70 text-slate-700 hover:bg-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 未完了タスク一覧 */}
      {statusFilter !== 'completed' && (
        activeItems.length === 0 ? (
          <div className="liquid-glass rounded-3xl p-8 text-center">
            <div className="text-lg font-extrabold text-slate-700">
              未完了のタスクはありません
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-500">
              下の「追加」ボタンから新しいタスクを登録できます
            </p>
          </div>
        ) : (
          <ul className="space-y-3">{activeItems.map(renderTodoItem)}</ul>
        )
      )}

      {/* 完了したタスク（ページ一番下に表示切替ボタン） */}
      {statusFilter === 'completed' ? (
        completedItems.length === 0 ? (
          <div className="liquid-glass rounded-3xl p-8 text-center">
            <div className="text-lg font-extrabold text-slate-700">
              完了したタスクはまだありません
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-500">
              完了にしたタスクがここに表示されます
            </p>
          </div>
        ) : (
          <ul className="space-y-3">{completedItems.map(renderTodoItem)}</ul>
        )
      ) : (
        completedItems.length > 0 && (
          <section className="space-y-3 pt-2">
            {statusFilter === 'active' ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowCompletedBottom((prev) => !prev)}
                  className="liquid-glass-pill flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold text-slate-700 transition active:scale-[0.99]"
                >
                  {showCompletedBottom ? (
                    <>
                      <ChevronUp className="h-4 w-4" />
                      <span>完了したタスクを隠す（{completedItems.length}件）</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4" />
                      <span>完了したタスクを表示する（{completedItems.length}件）</span>
                    </>
                  )}
                </button>
                {showCompletedBottom && (
                  <ul className="space-y-3">{completedItems.map(renderTodoItem)}</ul>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-extrabold tracking-wide text-slate-500">
                    完了したタスク（{completedItems.length}件）
                  </h3>
                </div>
                <ul className="space-y-3">{completedItems.map(renderTodoItem)}</ul>
              </>
            )}
          </section>
        )
      )}
    </div>
  );
}
