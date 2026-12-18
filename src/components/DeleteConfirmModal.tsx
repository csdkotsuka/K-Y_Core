import { FloatingModal } from './FloatingModal';

interface DeleteConfirmModalProps {
  open: boolean;
  title?: string;
  description?: string;
  itemName?: string;
  deleting?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export function DeleteConfirmModal({
  open,
  title = '削除の確認',
  description = 'この項目を削除しますか？削除すると元に戻せません。',
  itemName,
  deleting = false,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  return (
    <FloatingModal
      open={open}
      onClose={() => {
        if (!deleting) onCancel();
      }}
      title={title}
      variant="center"
    >
      <div className="space-y-4">
        <p className="text-sm font-bold leading-relaxed text-slate-700">
          {description}
        </p>

        {itemName && (
          <div className="rounded-2xl bg-slate-900/5 px-4 py-3 text-sm font-extrabold text-slate-900">
            {itemName}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="rounded-2xl bg-slate-900/8 py-3 text-sm font-extrabold text-slate-800 transition active:scale-95 disabled:opacity-50"
          >
            キャンセル
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void onConfirm()}
            className="rounded-2xl bg-rose-600 py-3 text-sm font-extrabold text-white shadow-md transition active:scale-95 disabled:opacity-50"
          >
            {deleting ? '削除中...' : '削除する'}
          </button>
        </div>
      </div>
    </FloatingModal>
  );
}
