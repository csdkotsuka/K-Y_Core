import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { FileText, FolderPlus, Paperclip, Trash2, X } from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import {
  deleteSharedAttachmentFile,
  uploadSharedAttachment,
} from '../lib/sharedSpaceService';
import type {
  SharedAttachment,
  SharedAuthor,
  SharedGroup,
  SharedSpaceItem,
} from '../types/sharedSpace';

interface SharedSpaceModalProps {
  open: boolean;
  initialItem: SharedSpaceItem | null;
  defaultAuthor: SharedAuthor;
  groups: SharedGroup[];
  onCreateGroup: (name: string) => Promise<SharedGroup>;
  onClose: () => void;
  onSave: (item: SharedSpaceItem, isNew: boolean) => Promise<void>;
  onDelete?: (item: SharedSpaceItem) => Promise<void>;
}

const AUTHORS: Array<{ id: SharedAuthor; label: string }> = [
  { id: 'kazuhiro', label: 'かずひろ' },
  { id: 'yu', label: 'ゆう' },
  { id: 'shared', label: 'ふたり' },
];

export function SharedSpaceModal({
  open,
  initialItem,
  defaultAuthor,
  groups,
  onCreateGroup,
  onClose,
  onSave,
  onDelete,
}: SharedSpaceModalProps) {
  const [title, setTitle] = useState('');
  const [addedBy, setAddedBy] = useState<SharedAuthor>(defaultAuthor);
  const [groupId, setGroupId] = useState<string>('');
  const [newGroupName, setNewGroupName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [showNewGroupInput, setShowNewGroupInput] = useState(false);
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<SharedAttachment | undefined>(
    undefined
  );
  const [removeExistingAttachment, setRemoveExistingAttachment] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmDeleteOpen(false);
    if (initialItem) {
      setTitle(initialItem.title);
      setAddedBy(initialItem.addedBy);
      setGroupId(initialItem.groupId || '');
      setUrl(initialItem.url || '');
      setText(initialItem.text || '');
      setExistingAttachment(initialItem.attachment);
      setRemoveExistingAttachment(false);
    } else {
      setTitle('');
      setAddedBy(defaultAuthor);
      setGroupId('');
      setUrl('');
      setText('');
      setExistingAttachment(undefined);
      setRemoveExistingAttachment(false);
    }
    setSelectedFile(null);
    setNewGroupName('');
    setShowNewGroupInput(false);
    setError(null);
  }, [open, initialItem, defaultAuthor]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (file) {
      setSelectedFile(file);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    }
    e.target.value = '';
  };

  const handleAddGroup = async () => {
    const trimmed = newGroupName.trim();
    if (!trimmed || creatingGroup) return;
    setCreatingGroup(true);
    try {
      const created = await onCreateGroup(trimmed);
      setGroupId(created.id);
      setNewGroupName('');
      setShowNewGroupInput(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'グループ作成に失敗しました。');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || submitting) return;

    setError(null);
    setSubmitting(true);
    try {
      const now = Date.now();
      const itemId =
        initialItem?.id || `share-${now}-${Math.random().toString(36).slice(2, 7)}`;

      let nextAttachment = removeExistingAttachment ? undefined : existingAttachment;

      if (selectedFile) {
        if (existingAttachment?.storagePath) {
          await deleteSharedAttachmentFile(existingAttachment.storagePath);
        }
        nextAttachment = await uploadSharedAttachment(itemId, selectedFile);
      } else if (removeExistingAttachment && existingAttachment?.storagePath) {
        await deleteSharedAttachmentFile(existingAttachment.storagePath);
      }

      const item: SharedSpaceItem = {
        id: itemId,
        title: trimmedTitle,
        addedBy,
        groupId: groupId || undefined,
        url: url.trim() || undefined,
        text: text.trim() || undefined,
        attachment: nextAttachment,
        createdAt: initialItem?.createdAt ?? now,
        updatedAt: now,
      };

      await onSave(item, !initialItem);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存に失敗しました。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initialItem || !onDelete || submitting) return;
    setSubmitting(true);
    try {
      await onDelete(initialItem);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FloatingModal
      open={open}
      onClose={onClose}
      title={initialItem ? '共有アイテムを編集' : '共有スペースに追加'}
      variant="sheet"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700"
          >
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            タイトル
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例：自宅Wi-Fiパスワード / 確定申告書類PDF"
            required
            autoFocus
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3.5 text-base font-bold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            上げた人
          </label>
          <div className="grid grid-cols-3 gap-2">
            {AUTHORS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAddedBy(a.id)}
                className={`rounded-2xl py-2.5 text-sm font-extrabold transition ${
                  addedBy === a.id
                    ? 'bg-slate-900 text-white shadow'
                    : 'bg-slate-900/5 text-slate-700'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-sm font-bold text-slate-700">グループ</label>
            <button
              type="button"
              onClick={() => setShowNewGroupInput((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-900/5 px-2.5 py-1 text-xs font-extrabold text-slate-700"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              新規グループ
            </button>
          </div>

          {showNewGroupInput && (
            <div className="mb-2 flex gap-2">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="グループ名（例：手続き・旅行・マニュアル）"
                className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={() => void handleAddGroup()}
                disabled={creatingGroup || !newGroupName.trim()}
                className="shrink-0 rounded-2xl bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-white disabled:opacity-50"
              >
                作成
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setGroupId('')}
              className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                groupId === ''
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-900/5 text-slate-600'
              }`}
            >
              未分類
            </button>
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupId(g.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                  groupId === g.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-900/5 text-slate-700'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            リンク URL（任意）
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            テキスト・メモ（任意）
          </label>
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="共有したいテキストや手順、ID・メモなど"
            className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700">
            ファイル添付（任意）
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx"
            onChange={handleFileChange}
            className="hidden"
          />

          {selectedFile ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-900/5 px-3.5 py-2.5 text-sm font-bold text-slate-800">
              <span className="flex min-w-0 items-center gap-2 truncate">
                <FileText className="h-4 w-4 shrink-0" />
                <span className="truncate">{selectedFile.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                aria-label="添付を取消"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : existingAttachment && !removeExistingAttachment ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-900/5 px-3.5 py-2.5 text-sm font-bold text-slate-800">
              <span className="flex min-w-0 items-center gap-2 truncate">
                <FileText className="h-4 w-4 shrink-0" />
                <span className="truncate">{existingAttachment.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setRemoveExistingAttachment(true)}
                aria-label="添付を削除"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 py-3 text-sm font-extrabold text-slate-700 transition active:scale-[0.99]"
            >
              <Paperclip className="h-4 w-4" />
              画像・PDF・書類ファイルを選ぶ
            </button>
          )}
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="submit"
            disabled={submitting || !title.trim()}
            className="w-full rounded-2xl bg-slate-900 py-4 text-lg font-extrabold text-white shadow-lg transition active:scale-[0.99] disabled:opacity-50"
          >
            {submitting ? '保存中...' : initialItem ? '変更を保存' : '共有スペースに保存'}
          </button>

          {initialItem && onDelete && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500/10 py-3.5 text-base font-extrabold text-rose-700 transition active:scale-[0.99]"
            >
              <Trash2 className="h-5 w-5" />
              <span>削除する</span>
            </button>
          )}
        </div>
      </form>

      <DeleteConfirmModal
        open={confirmDeleteOpen}
        title="共有スペースの削除"
        description="このアイテムを削除しますか？削除すると元に戻せません。"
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
