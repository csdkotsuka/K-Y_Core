import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { TODO_ASSIGNEE_LABELS, TODO_PRIORITY_LABELS } from '../lib/defaults';
import type { TodoAssignee, TodoItem, TodoPriority } from '../types/todo';

interface TodoModalProps {
  open: boolean;
  initialItem: TodoItem | null;
  onClose: () => void;
  onSave: (item: TodoItem) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const ASSIGNEES: TodoAssignee[] = ['shared', 'kazuhiro', 'yu'];
const PRIORITIES: TodoPriority[] = ['high', 'normal', 'low'];

/**
 * ToDo追加・編集モーダル（ESC・背景クリックで閉じる）
 */
export function TodoModal({
  open,
  initialItem,
  onClose,
  onSave,
  onDelete,
}: TodoModalProps) {
  const [title, setTitle] = useState('');
  const [assignee, setAssignee] = useState<TodoAssignee>('shared');
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [dueDate, setDueDate] = useState('');
  const [memo, setMemo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDeleteOpen(false);
    if (initialItem) {
      setTitle(initialItem.title);
      setAssignee(initialItem.assignee);
      setPriority(initialItem.priority);
      setDueDate(initialItem.dueDate || '');
      setMemo(initialItem.memo || '');
    } else {
      setTitle('');
      setAssignee('shared');
      setPriority('normal');
      setDueDate('');
      setMemo('');
    }
  }, [open, initialItem]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    try {
      const now = Date.now();
      const item: TodoItem = initialItem
        ? {
            ...initialItem,
            title: trimmed,
            assignee,
            priority,
            dueDate: dueDate || undefined,
            memo: memo.trim() || undefined,
            updatedAt: now,
          }
        : {
            id: `todo-${now}-${Math.random().toString(36).slice(2, 7)}`,
            title: trimmed,
            completed: false,
            assignee,
            priority,
            dueDate: dueDate || undefined,
            memo: memo.trim() || undefined,
            createdBy: assignee === 'yu' ? 'yu' : 'kazuhiro',
            createdAt: now,
            updatedAt: now,
          };
      await onSave(item);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initialItem || !onDelete || submitting) return;
    setSubmitting(true);
    try {
      await onDelete(initialItem.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FloatingModal
      open={open}
      onClose={onClose}
      title={initialItem ? 'タスクを編集' : '新しいタスク'}
      variant="sheet"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* タスク名 */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            やること
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例：牛乳とコーヒーを買う"
            required
            autoFocus
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3.5 text-lg font-bold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {/* 担当 */}
        <div>
          <span className="mb-1.5 block text-sm font-bold text-slate-700">
            担当
          </span>
          <div className="grid grid-cols-3 gap-2">
            {ASSIGNEES.map((a) => {
              const selected = assignee === a;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAssignee(a)}
                  className={`min-h-[48px] rounded-2xl text-base font-extrabold transition active:scale-95 ${
                    selected
                      ? 'bg-slate-900 text-white shadow'
                      : 'bg-white/80 text-slate-700 hover:bg-white'
                  }`}
                >
                  {TODO_ASSIGNEE_LABELS[a]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 優先度 */}
        <div>
          <span className="mb-1.5 block text-sm font-bold text-slate-700">
            優先度
          </span>
          <div className="grid grid-cols-3 gap-2">
            {PRIORITIES.map((p) => {
              const selected = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`min-h-[46px] rounded-2xl text-sm font-extrabold transition active:scale-95 ${
                    selected
                      ? p === 'high'
                        ? 'bg-rose-600 text-white shadow'
                        : 'bg-slate-900 text-white shadow'
                      : 'bg-white/80 text-slate-700 hover:bg-white'
                  }`}
                >
                  {TODO_PRIORITY_LABELS[p]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 期限 */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            期限（任意）
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-bold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {/* メモ */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            メモ（任意）
          </label>
          <textarea
            rows={2}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="補足があれば入力"
            className="w-full resize-none rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-medium text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {/* アクションボタン */}
        <div className="flex items-center gap-3 pt-1">
          {initialItem && onDelete && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={submitting}
              aria-label="タスクを削除"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 transition active:scale-95 disabled:opacity-50"
            >
              <Trash2 className="h-6 w-6" />
            </button>
          )}
          <button
            type="submit"
            disabled={!title.trim() || submitting}
            className="flex h-14 flex-1 items-center justify-center rounded-2xl bg-slate-900 text-lg font-extrabold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-40"
          >
            {submitting ? '保存中...' : initialItem ? '更新する' : '追加する'}
          </button>
        </div>
      </form>

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="タスクの削除"
        description="このタスクを削除しますか？削除すると元に戻せません。"
        itemName={initialItem?.title}
        deleting={submitting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          await handleDelete();
        }}
      />
    </FloatingModal>
  );
}
