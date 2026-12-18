import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  FolderPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import type {
  SharedAuthor,
  SharedGroup,
  SharedItemFilterType,
  SharedSpaceItem,
} from '../types/sharedSpace';

export type SharedAuthorFilter = 'all' | SharedAuthor;

interface SharedSpaceViewProps {
  items: SharedSpaceItem[];
  groups: SharedGroup[];
  typeFilter: SharedItemFilterType;
  authorFilter: SharedAuthorFilter;
  groupFilter: string; // 'all' | 'ungrouped' | groupId
  onChangeAuthorFilter: (filter: SharedAuthorFilter) => void;
  onChangeGroupFilter: (groupId: string) => void;
  onCreateGroup: (name: string) => Promise<SharedGroup>;
  onDeleteGroup: (id: string) => Promise<void>;
  onOpenAdd: () => void;
  onOpenEdit: (item: SharedSpaceItem) => void;
}

const AUTHOR_FILTERS: Array<{ id: SharedAuthorFilter; label: string }> = [
  { id: 'all', label: '全員' },
  { id: 'kazuhiro', label: 'かずひろ' },
  { id: 'yu', label: 'ゆう' },
  { id: 'shared', label: 'ふたり' },
];

const AUTHOR_META: Record<
  SharedAuthor,
  { label: string; badgeClass: string; dotClass: string }
> = {
  kazuhiro: {
    label: 'かずひろ',
    badgeClass: 'bg-sky-500/15 text-sky-800',
    dotClass: 'bg-sky-500',
  },
  yu: {
    label: 'ゆう',
    badgeClass: 'bg-rose-500/15 text-rose-800',
    dotClass: 'bg-rose-500',
  },
  shared: {
    label: 'ふたり',
    badgeClass: 'bg-violet-500/15 text-violet-800',
    dotClass: 'bg-violet-500',
  },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateYmd(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export function SharedSpaceView({
  items,
  groups,
  typeFilter,
  authorFilter,
  groupFilter,
  onChangeAuthorFilter,
  onChangeGroupFilter,
  onCreateGroup,
  onDeleteGroup,
  onOpenAdd,
  onOpenEdit,
}: SharedSpaceViewProps) {
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTargetGroup, setDeleteTargetGroup] = useState<SharedGroup | null>(null);
  const [deletingGroup, setDeletingGroup] = useState(false);

  const groupMap = useMemo(() => {
    const map = new Map<string, SharedGroup>();
    for (const g of groups) {
      map.set(g.id, g);
    }
    return map;
  }, [groups]);

  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        if (typeFilter === 'file' && !item.attachment) return false;
        if (typeFilter === 'text_link' && !item.text && !item.url) return false;
        if (authorFilter !== 'all' && item.addedBy !== authorFilter) return false;
        if (groupFilter === 'ungrouped' && item.groupId) return false;
        if (
          groupFilter !== 'all' &&
          groupFilter !== 'ungrouped' &&
          item.groupId !== groupFilter
        ) {
          return false;
        }
        return true;
      }),
    [items, typeFilter, authorFilter, groupFilter]
  );

  const handleCreateGroupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed || creatingGroup) return;
    setCreatingGroup(true);
    try {
      await onCreateGroup(trimmed);
      setNewGroupName('');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleCopyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1500);
    } catch {
      // ignore clipboard failure
    }
  };

  return (
    <div className="space-y-4">
      {/* サマリー＆絞り込みカード */}
      <section className="liquid-glass rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-500">共有ボックス</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-black tracking-tight text-slate-900">
                {filteredItems.length}
              </span>
              <span className="text-base font-bold text-slate-500">
                件（全 {items.length}件）
              </span>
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

        {/* 上げた人フィルタ */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-0.5">
          {AUTHOR_FILTERS.map((f) => {
            const selected = authorFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeAuthorFilter(f.id)}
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

        {/* グループフィルタ */}
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onChangeGroupFilter('all')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              groupFilter === 'all'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-slate-900/5 text-slate-600'
            }`}
          >
            全グループ
          </button>

          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onChangeGroupFilter(g.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                groupFilter === g.id
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-slate-900/5 text-slate-700'
              }`}
            >
              {g.name}
            </button>
          ))}

          <button
            type="button"
            onClick={() => onChangeGroupFilter('ungrouped')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              groupFilter === 'ungrouped'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-slate-900/5 text-slate-500'
            }`}
          >
            未分類
          </button>

          <button
            type="button"
            onClick={() => setGroupModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-slate-400/70 bg-white/60 px-3 py-1.5 text-xs font-extrabold text-slate-700 transition active:scale-95"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            グループ管理
          </button>
        </div>
      </section>

      {/* アイテム一覧 */}
      {filteredItems.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-8 text-center">
          <div className="text-lg font-extrabold text-slate-700">
            共有アイテムはありません
          </div>
          <p className="mt-1.5 text-sm font-bold text-slate-500">
            「追加」ボタンからファイル・リンク・テキストを共有できます
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredItems.map((item) => {
            const authorMeta = AUTHOR_META[item.addedBy] || AUTHOR_META.shared;
            const group = item.groupId ? groupMap.get(item.groupId) : undefined;

            return (
              <li key={item.id} className="liquid-glass rounded-3xl p-4">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenEdit(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenEdit(item);
                    }
                  }}
                  className="cursor-pointer space-y-2.5 text-left"
                >
                  <div className="text-lg font-extrabold leading-snug text-slate-900">
                    {item.title}
                  </div>

                  {item.text && (
                    <div className="relative rounded-2xl bg-white/75 p-3 text-sm font-semibold whitespace-pre-wrap break-words text-slate-800">
                      <div className="pr-8">{item.text}</div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCopyText(item.id, item.text!);
                        }}
                        aria-label="テキストをコピー"
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-xl bg-slate-900/5 text-slate-600 hover:bg-slate-900/10"
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-2xl bg-sky-500/12 px-3 py-2 text-xs font-extrabold text-sky-900 hover:bg-sky-500/20"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.url}</span>
                    </a>
                  )}

                  {item.attachment && (
                    <div onClick={(e) => e.stopPropagation()}>
                      {item.attachment.isImage ? (
                        <button
                          type="button"
                          onClick={() => setPreviewImageUrl(item.attachment!.url)}
                          className="block overflow-hidden rounded-2xl"
                        >
                          <img
                            src={item.attachment.url}
                            alt={item.attachment.name}
                            className="max-h-52 w-auto rounded-2xl object-cover"
                          />
                        </button>
                      ) : (
                        <a
                          href={item.attachment.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2.5 rounded-2xl bg-slate-900/5 px-3.5 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-slate-900/10"
                        >
                          <FileText className="h-4 w-4 shrink-0 text-slate-600" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{item.attachment.name}</div>
                            <div className="text-[10px] font-bold text-slate-500">
                              {formatBytes(item.attachment.size)}
                            </div>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold ${authorMeta.badgeClass}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${authorMeta.dotClass}`} />
                      {authorMeta.label}が共有
                    </span>

                    {group && (
                      <span className="rounded-full bg-sky-500/12 px-2.5 py-1 text-xs font-extrabold text-sky-800">
                        {group.name}
                      </span>
                    )}

                    <span className="ml-auto text-[11px] font-bold text-slate-400">
                      {formatDateYmd(item.createdAt)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* グループ作成・管理モーダル */}
      <FloatingModal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        title="グループ管理"
      >
        <div className="space-y-4">
          <form onSubmit={handleCreateGroupSubmit} className="flex gap-2">
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="新しいグループ名（例：手続き・旅行）"
              className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={creatingGroup || !newGroupName.trim()}
              className="shrink-0 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-50"
            >
              追加
            </button>
          </form>

          {groups.length === 0 ? (
            <div className="rounded-2xl bg-slate-900/5 px-4 py-3 text-sm font-bold text-slate-500">
              まだグループはありません
            </div>
          ) : (
            <ul className="space-y-2">
              {groups.map((g) => (
                <li
                  key={g.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-slate-900/5 px-4 py-2.5"
                >
                  <span className="truncate text-sm font-extrabold text-slate-900">
                    {g.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetGroup(g)}
                    aria-label={`${g.name} を削除`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </FloatingModal>

      {/* 画像拡大モーダル */}
      <FloatingModal
        open={Boolean(previewImageUrl)}
        onClose={() => setPreviewImageUrl(null)}
        title="共有画像"
      >
        {previewImageUrl && (
          <img
            src={previewImageUrl}
            alt="共有画像"
            className="max-h-[65dvh] w-full rounded-2xl bg-slate-100 object-contain"
          />
        )}
      </FloatingModal>

      <DeleteConfirmModal
        open={Boolean(deleteTargetGroup)}
        title="グループの削除"
        description="このグループを削除しますか？グループ内の共有アイテムは未分類になります。"
        itemName={deleteTargetGroup?.name}
        deleting={deletingGroup}
        onCancel={() => {
          if (!deletingGroup) setDeleteTargetGroup(null);
        }}
        onConfirm={() => {
          if (!deleteTargetGroup || deletingGroup) return;
          const target = deleteTargetGroup;
          setDeletingGroup(true);
          void onDeleteGroup(target.id)
            .then(() => setDeleteTargetGroup(null))
            .finally(() => setDeletingGroup(false));
        }}
      />
    </div>
  );
}
