import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookmarkPlus,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  EyeOff,
  History,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { deliverPdfBlob } from '../lib/invoicePdf';
import {
  inferHonorific,
  normalizePartyName,
  parseInvoiceText,
} from '../lib/invoiceTextParser';
import type { InvoiceTab } from './InvoiceBottomNav';
import type {
  InvoiceHonorific,
  InvoiceItemPreset,
  InvoiceLineItem,
  InvoiceParty,
  InvoicePartyRole,
  InvoicePdfRecord,
} from '../types/invoice';

export interface InvoiceInitialDraft {
  issueDate?: string;
  subject?: string;
  recipientId?: string;
  senderId?: string;
  itemName?: string;
  unit?: number;
  amount?: number;
  remarks?: string;
}

interface InvoiceViewProps {
  tab: InvoiceTab;
  parties: InvoiceParty[];
  itemPresets: InvoiceItemPreset[];
  historyItems: InvoicePdfRecord[];
  onSaveParty: (party: InvoiceParty) => Promise<void>;
  onDeleteParty: (id: string) => Promise<void>;
  onSaveItemPreset: (preset: InvoiceItemPreset) => Promise<void>;
  onDeleteItemPreset: (id: string) => Promise<void>;
  onRenameHistoryItem: (record: InvoicePdfRecord, nextFilename: string) => Promise<void>;
  onToggleHistoryHidden: (record: InvoicePdfRecord, hidden: boolean) => Promise<void>;
  onDeleteHistoryItem: (record: InvoicePdfRecord) => Promise<void>;
  onPrintPdf: () => void;
  exportingPdf?: boolean;
  pdfStatusMessage?: string | null;
  initialDraft?: InvoiceInitialDraft | null;
  onConsumeInitialDraft?: () => void;
}

function getTodayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatJapaneseDate(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return ymd;
  return `${Number(m[1])}年${Number(m[2])}月${Number(m[3])}日`;
}

function formatYen(amount: number): string {
  return `¥${Math.round(amount).toLocaleString('ja-JP')}`;
}

function formatRecipientLine(party?: InvoiceParty | null): string {
  if (!party) return '';
  if (party.honorific === 'なし') return party.name;
  const honorific = party.honorific || '様';
  return `${party.name}　${honorific}`;
}

function hasBankAccount(party: InvoiceParty): boolean {
  return Boolean(
    party.bankName?.trim() ||
      party.accountNumber?.trim() ||
      party.accountHolder?.trim()
  );
}

function resolvePartyRole(party: InvoiceParty): InvoicePartyRole {
  if (party.role === 'recipient' || party.role === 'sender') return party.role;
  return hasBankAccount(party) ? 'sender' : 'recipient';
}

function createEmptyLine(): InvoiceLineItem {
  return {
    id: `line_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`,
    name: '',
    unit: 1,
    unitPrice: 0,
    amount: 0,
  };
}

export function InvoiceView({
  tab,
  parties,
  itemPresets,
  historyItems,
  onSaveParty,
  onDeleteParty,
  onSaveItemPreset,
  onDeleteItemPreset,
  onRenameHistoryItem,
  onToggleHistoryHidden,
  onDeleteHistoryItem,
  onPrintPdf,
  exportingPdf = false,
  pdfStatusMessage = null,
  initialDraft,
  onConsumeInitialDraft,
}: InvoiceViewProps) {
  const [issueDate, setIssueDate] = useState(getTodayYmd);
  const [subject, setSubject] = useState('活動行動費');
  const [recipientId, setRecipientId] = useState('');
  const [senderId, setSenderId] = useState('');
  const [lines, setLines] = useState<InvoiceLineItem[]>(() => [createEmptyLine()]);
  const [remarks, setRemarks] = useState('');
  const [voiceDraftReady, setVoiceDraftReady] = useState(false);
  const [importText, setImportText] = useState('');
  const [importOpen, setImportOpen] = useState(true);
  const [importingText, setImportingText] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!initialDraft) return;
    if (initialDraft.issueDate) setIssueDate(initialDraft.issueDate);
    if (initialDraft.subject) setSubject(initialDraft.subject);
    if (initialDraft.recipientId) setRecipientId(initialDraft.recipientId);
    if (initialDraft.senderId) setSenderId(initialDraft.senderId);
    if (initialDraft.remarks !== undefined) setRemarks(initialDraft.remarks);
    if (initialDraft.itemName || initialDraft.amount) {
      const unit = initialDraft.unit && initialDraft.unit > 0 ? initialDraft.unit : 1;
      const amount = Math.round(initialDraft.amount || 0);
      const unitPrice = unit > 0 ? Math.round(amount / unit) : amount;
      setLines([
        {
          id: `line_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`,
          name: initialDraft.itemName || initialDraft.subject || '',
          unit,
          unitPrice,
          amount,
        },
      ]);
    }
    setVoiceDraftReady(true);
    onConsumeInitialDraft?.();
  }, [initialDraft, onConsumeInitialDraft]);

  const [savedLineIds, setSavedLineIds] = useState<Record<string, boolean>>({});
  const [historySubView, setHistorySubView] = useState<'visible' | 'hidden'>('visible');
  const [hideTargetHistory, setHideTargetHistory] =
    useState<InvoicePdfRecord | null>(null);
  const [hidingHistory, setHidingHistory] = useState(false);
  const [restoringHistoryId, setRestoringHistoryId] = useState<string | null>(null);
  const [deleteTargetHistory, setDeleteTargetHistory] =
    useState<InvoicePdfRecord | null>(null);
  const [deletingHistory, setDeletingHistory] = useState(false);
  const [renameTargetHistory, setRenameTargetHistory] =
    useState<InvoicePdfRecord | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renamingHistory, setRenamingHistory] = useState(false);
  const [downloadingHistoryId, setDownloadingHistoryId] = useState<string | null>(null);

  const visibleHistoryItems = useMemo(
    () => historyItems.filter((item) => !item.hiddenAt),
    [historyItems]
  );
  const hiddenHistoryItems = useMemo(
    () => historyItems.filter((item) => Boolean(item.hiddenAt)),
    [historyItems]
  );

  // 宛先・請求元（振込先含む）登録・編集モーダル
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<InvoiceParty | null>(null);
  const [partyAssignTarget, setPartyAssignTarget] = useState<
    'recipient' | 'sender' | null
  >(null);
  const [pRole, setPRole] = useState<InvoicePartyRole>('recipient');
  const [pName, setPName] = useState('');
  const [pHonorific, setPHonorific] = useState<InvoiceHonorific>('様');
  const [pPostal, setPPostal] = useState('');
  const [pAddress, setPAddress] = useState('');
  const [pTel, setPTel] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pBankName, setPBankName] = useState('');
  const [pBranchName, setPBranchName] = useState('');
  const [pAccountType, setPAccountType] = useState<'普通' | '当座'>('普通');
  const [pAccountNumber, setPAccountNumber] = useState('');
  const [pAccountHolder, setPAccountHolder] = useState('');
  const [savingParty, setSavingParty] = useState(false);

  // 明細プリセット編集モーダル（登録リストタブ用）
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<InvoiceItemPreset | null>(null);
  const [prName, setPrName] = useState('');
  const [prUnit, setPrUnit] = useState('1');
  const [prUnitPrice, setPrUnitPrice] = useState('0');
  const [savingPreset, setSavingPreset] = useState(false);
  const [deleteTargetParty, setDeleteTargetParty] = useState<InvoiceParty | null>(null);
  const [deletingParty, setDeletingParty] = useState(false);
  const [deleteTargetPreset, setDeleteTargetPreset] = useState<InvoiceItemPreset | null>(null);
  const [deletingPreset, setDeletingPreset] = useState(false);

  const recipients = useMemo(
    () => parties.filter((p) => resolvePartyRole(p) === 'recipient'),
    [parties]
  );

  const senders = useMemo(
    () => parties.filter((p) => resolvePartyRole(p) === 'sender'),
    [parties]
  );

  const recipient = useMemo(
    () => parties.find((p) => p.id === recipientId) || null,
    [parties, recipientId]
  );

  const sender = useMemo(
    () => parties.find((p) => p.id === senderId) || null,
    [parties, senderId]
  );

  const bankName = sender?.bankName || '';
  const branchName = sender?.branchName || '';
  const accountType = sender?.accountType || '普通';
  const accountNumber = sender?.accountNumber || '';
  const accountHolder = sender?.accountHolder || '';

  const subtotal = useMemo(
    () => lines.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [lines]
  );
  const total = subtotal;

  const updateLine = (id: string, patch: Partial<InvoiceLineItem>) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const next = { ...line, ...patch };
        if ('unit' in patch || 'unitPrice' in patch) {
          if (!('amount' in patch)) {
            next.amount = Math.round((next.unit || 0) * (next.unitPrice || 0));
          }
        }
        return next;
      })
    );
  };

  const handleSelectPresetForLine = (lineId: string, presetId: string) => {
    if (!presetId) {
      updateLine(lineId, { presetId: undefined });
      return;
    }
    const preset = itemPresets.find((p) => p.id === presetId);
    if (!preset) return;
    updateLine(lineId, {
      presetId: preset.id,
      name: preset.name,
      unit: preset.unit,
      unitPrice: preset.unitPrice,
      amount: Math.round(preset.unit * preset.unitPrice),
    });
  };

  const handleSaveLineAsPreset = async (line: InvoiceLineItem) => {
    if (!line.name.trim()) return;
    const now = Date.now();
    const existing = line.presetId
      ? itemPresets.find((p) => p.id === line.presetId)
      : undefined;
    const preset: InvoiceItemPreset = {
      id: existing?.id || `inv_item_${now}_${crypto.randomUUID().slice(0, 6)}`,
      name: line.name.trim(),
      unit: Number(line.unit) || 1,
      unitPrice: Number(line.unitPrice) || Number(line.amount) || 0,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await onSaveItemPreset(preset);
    updateLine(line.id, { presetId: preset.id });
    setSavedLineIds((prev) => ({ ...prev, [line.id]: true }));
    setTimeout(() => {
      setSavedLineIds((prev) => ({ ...prev, [line.id]: false }));
    }, 1800);
  };

  const openPartyModal = (
    party: InvoiceParty | null,
    assignTarget: 'recipient' | 'sender' | null = null,
    defaultRole: InvoicePartyRole = 'recipient'
  ) => {
    setEditingParty(party);
    setPartyAssignTarget(assignTarget);
    setPRole(party ? resolvePartyRole(party) : assignTarget || defaultRole);
    setPName(party?.name || '');
    setPHonorific(party?.honorific || '様');
    setPPostal(party?.postalCode || '');
    setPAddress(party?.address || '');
    setPTel(party?.tel || '');
    setPEmail(party?.email || '');
    setPBankName(party?.bankName || '');
    setPBranchName(party?.branchName || '');
    setPAccountType(party?.accountType || '普通');
    setPAccountNumber(party?.accountNumber || '');
    setPAccountHolder(party?.accountHolder || '');
    setPartyModalOpen(true);
  };

  const handleSubmitParty = async (e: FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || savingParty) return;
    setSavingParty(true);
    try {
      const now = Date.now();
      const party: InvoiceParty = {
        id: editingParty?.id || `inv_party_${now}_${crypto.randomUUID().slice(0, 6)}`,
        role: pRole,
        name: pName.trim(),
        honorific: pHonorific,
        postalCode: pPostal.trim() || undefined,
        address: pAddress.trim() || undefined,
        tel: pTel.trim() || undefined,
        email: pEmail.trim() || undefined,
        bankName: pRole === 'sender' ? pBankName.trim() || undefined : undefined,
        branchName: pRole === 'sender' ? pBranchName.trim() || undefined : undefined,
        accountType:
          pRole === 'sender' && pBankName.trim() ? pAccountType : undefined,
        accountNumber:
          pRole === 'sender' ? pAccountNumber.trim() || undefined : undefined,
        accountHolder:
          pRole === 'sender' ? pAccountHolder.trim() || undefined : undefined,
        createdAt: editingParty?.createdAt || now,
        updatedAt: now,
      };
      await onSaveParty(party);
      if (partyAssignTarget === 'recipient' && pRole === 'recipient') {
        setRecipientId(party.id);
      } else if (partyAssignTarget === 'sender' && pRole === 'sender') {
        setSenderId(party.id);
      }
      setPartyModalOpen(false);
    } finally {
      setSavingParty(false);
    }
  };

  const openPresetModal = (preset: InvoiceItemPreset | null) => {
    setEditingPreset(preset);
    setPrName(preset?.name || '');
    setPrUnit(String(preset?.unit ?? 1));
    setPrUnitPrice(String(preset?.unitPrice ?? 0));
    setPresetModalOpen(true);
  };

  const handleSubmitPreset = async (e: FormEvent) => {
    e.preventDefault();
    if (!prName.trim() || savingPreset) return;
    setSavingPreset(true);
    try {
      const now = Date.now();
      const preset: InvoiceItemPreset = {
        id:
          editingPreset?.id ||
          `inv_item_${now}_${crypto.randomUUID().slice(0, 6)}`,
        name: prName.trim(),
        unit: Number(prUnit) || 1,
        unitPrice: Number(prUnitPrice) || 0,
        createdAt: editingPreset?.createdAt || now,
        updatedAt: now,
      };
      await onSaveItemPreset(preset);
      setPresetModalOpen(false);
    } finally {
      setSavingPreset(false);
    }
  };

  const handleApplyImportText = async () => {
    const trimmed = importText.trim();
    if (!trimmed || importingText) return;
    setImportingText(true);
    setImportSummary(null);

    try {
      const parsed = parseInvoiceText(trimmed);
      const hasAnyField = Boolean(
        parsed.recipientName ||
          parsed.senderName ||
          parsed.subject ||
          parsed.itemPersonName ||
          parsed.amount !== undefined ||
          parsed.bankName ||
          parsed.branchName ||
          parsed.accountNumber ||
          parsed.accountHolder
      );

      if (!hasAnyField) {
        setImportSummary({
          ok: false,
          message:
            '読み取れる項目が見つかりませんでした。【宛名】【請求者】【件名】【振込先】などの見出しを含めて貼り付けてください。',
        });
        return;
      }

      const actions: string[] = [];
      let workingParties = [...parties];

      const findPartyByName = (name: string, targetRole: InvoicePartyRole) => {
        const target = normalizePartyName(name);
        return workingParties.find(
          (p) =>
            resolvePartyRole(p) === targetRole &&
            (normalizePartyName(p.name) === target || p.name.trim() === name.trim())
        );
      };

      // 1. 宛名（請求先）
      if (parsed.recipientName) {
        const existingRecipient = findPartyByName(parsed.recipientName, 'recipient');
        if (existingRecipient) {
          setRecipientId(existingRecipient.id);
          actions.push(`宛名「${existingRecipient.name}」（既存）`);
        } else {
          const now = Date.now();
          const newRecipient: InvoiceParty = {
            id: `inv_party_${now}_${crypto.randomUUID().slice(0, 6)}`,
            role: 'recipient',
            name: parsed.recipientName,
            honorific:
              parsed.recipientHonorific || inferHonorific(parsed.recipientName),
            createdAt: now,
            updatedAt: now,
          };
          await onSaveParty(newRecipient);
          workingParties = [...workingParties, newRecipient];
          setRecipientId(newRecipient.id);
          actions.push(`宛名「${newRecipient.name}」を新規登録`);
        }
      }

      // 2. 請求者（＋振込先）
      const hasSenderDetails = Boolean(
        parsed.senderPostalCode ||
          parsed.senderAddress ||
          parsed.senderTel ||
          parsed.senderEmail ||
          parsed.bankName ||
          parsed.branchName ||
          parsed.accountType ||
          parsed.accountNumber ||
          parsed.accountHolder
      );

      if (parsed.senderName) {
        const existingSender = findPartyByName(parsed.senderName, 'sender');
        if (existingSender) {
          if (hasSenderDetails) {
            const updatedSender: InvoiceParty = {
              ...existingSender,
              role: 'sender',
              postalCode: parsed.senderPostalCode || existingSender.postalCode,
              address: parsed.senderAddress || existingSender.address,
              tel: parsed.senderTel || existingSender.tel,
              email: parsed.senderEmail || existingSender.email,
              bankName: parsed.bankName || existingSender.bankName,
              branchName: parsed.branchName || existingSender.branchName,
              accountType:
                parsed.accountType ||
                existingSender.accountType ||
                (parsed.bankName || existingSender.bankName ? '普通' : undefined),
              accountNumber: parsed.accountNumber || existingSender.accountNumber,
              accountHolder: parsed.accountHolder || existingSender.accountHolder,
              updatedAt: Date.now(),
            };
            await onSaveParty(updatedSender);
            actions.push(`請求者「${updatedSender.name}」（既存情報を更新）`);
          } else {
            actions.push(`請求者「${existingSender.name}」（既存）`);
          }
          setSenderId(existingSender.id);
        } else {
          const now = Date.now();
          const newSender: InvoiceParty = {
            id: `inv_party_${now}_${crypto.randomUUID().slice(0, 6)}`,
            role: 'sender',
            name: parsed.senderName,
            honorific: inferHonorific(parsed.senderName),
            postalCode: parsed.senderPostalCode,
            address: parsed.senderAddress,
            tel: parsed.senderTel,
            email: parsed.senderEmail,
            bankName: parsed.bankName,
            branchName: parsed.branchName,
            accountType:
              parsed.accountType || (parsed.bankName ? '普通' : undefined),
            accountNumber: parsed.accountNumber,
            accountHolder: parsed.accountHolder,
            createdAt: now,
            updatedAt: now,
          };
          await onSaveParty(newSender);
          setSenderId(newSender.id);
          actions.push(`請求者「${newSender.name}」を新規登録`);
        }
      } else if (hasSenderDetails && sender) {
        const updatedSender: InvoiceParty = {
          ...sender,
          role: 'sender',
          postalCode: parsed.senderPostalCode || sender.postalCode,
          address: parsed.senderAddress || sender.address,
          tel: parsed.senderTel || sender.tel,
          email: parsed.senderEmail || sender.email,
          bankName: parsed.bankName || sender.bankName,
          branchName: parsed.branchName || sender.branchName,
          accountType:
            parsed.accountType ||
            sender.accountType ||
            (parsed.bankName || sender.bankName ? '普通' : undefined),
          accountNumber: parsed.accountNumber || sender.accountNumber,
          accountHolder: parsed.accountHolder || sender.accountHolder,
          updatedAt: Date.now(),
        };
        await onSaveParty(updatedSender);
        actions.push(`請求者「${updatedSender.name}」の情報を更新`);
      }

      // 3. 件名・明細金額
      const effectiveSubject = parsed.subject || subject || '活動行動費';
      if (parsed.subject) {
        setSubject(parsed.subject);
        actions.push(`件名「${parsed.subject}」`);
      }

      if (parsed.amount !== undefined || parsed.itemPersonName) {
        const nextAmount =
          parsed.amount !== undefined
            ? Math.round(parsed.amount)
            : Math.round(lines[0]?.amount || 0);
        const lineName = parsed.itemPersonName
          ? `${effectiveSubject}（${parsed.itemPersonName}）`
          : effectiveSubject;
        setLines([
          {
            id: `line_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`,
            name: lineName,
            unit: 1,
            unitPrice: nextAmount,
            amount: nextAmount,
          },
        ]);
        actions.push(`明細「${lineName}」¥${nextAmount.toLocaleString('ja-JP')}`);
      }

      setImportSummary({
        ok: true,
        message: `反映しました：${actions.join(' / ')}`,
      });
    } catch (err) {
      setImportSummary({
        ok: false,
        message:
          err instanceof Error
            ? `反映に失敗しました: ${err.message}`
            : 'テキストの反映に失敗しました。',
      });
    } finally {
      setImportingText(false);
    }
  };

  return (
    <div className="space-y-4">
      {tab === 'editor' ? (
        <>
          {/* 入力フォーム（印刷時は非表示） */}
          <div className="space-y-4 print:hidden">
            {/* テキスト貼り付け自動入力（継続用 / 初回用 / 一部テキスト対応） */}
            <section className="liquid-glass rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen((prev) => !prev)}
                  className="flex items-center gap-2 text-left text-xs font-extrabold text-slate-800"
                >
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <span>テキストから自動入力（継続用 / 初回用）</span>
                  {importOpen ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </button>
                {importText && (
                  <button
                    type="button"
                    onClick={() => {
                      setImportText('');
                      setImportSummary(null);
                    }}
                    className="rounded-full bg-slate-900/5 px-2.5 py-1 text-[11px] font-bold text-slate-500 hover:text-slate-800"
                  >
                    クリア
                  </button>
                )}
              </div>

              {importOpen && (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder={`提出テキスト（全部または一部）をそのまま貼り付け\n例：\n【宛名】株式会社〇〇\n【請求者】山田太郎\n【件名】活動行動費\n・山田太郎、30,000円`}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-sky-500"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-500">
                      未登録の宛名・請求者は自動でレコード登録されます
                    </span>
                    <button
                      type="button"
                      disabled={!importText.trim() || importingText}
                      onClick={() => void handleApplyImportText()}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition active:scale-95 disabled:opacity-40"
                    >
                      {importingText ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>{importingText ? '反映中...' : '解析して反映'}</span>
                    </button>
                  </div>
                  {importSummary && (
                    <div
                      className={`rounded-2xl px-3.5 py-2 text-xs font-bold ${
                        importSummary.ok
                          ? 'bg-emerald-500/15 text-emerald-900'
                          : 'bg-rose-500/15 text-rose-900'
                      }`}
                    >
                      {importSummary.message}
                    </div>
                  )}
                </div>
              )}
            </section>
            {voiceDraftReady && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-sky-200 bg-sky-50/90 px-4 py-3.5 shadow-sm">
                <div className="text-xs font-extrabold text-sky-900">
                  請求書を入力しました。PDFでダウンロードしますか？
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={() => {
                      setVoiceDraftReady(false);
                      onPrintPdf();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white transition active:scale-95 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>PDFをダウンロード</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceDraftReady(false)}
                    className="rounded-2xl bg-white px-3 py-2 text-xs font-extrabold text-slate-600 ring-1 ring-slate-200 transition active:scale-95"
                  >
                    あとで
                  </button>
                </div>
              </section>
            )}
            {/* 基本情報：日付・件名 */}
            <section className="liquid-glass rounded-3xl p-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-600">
                    日付（自動入力）
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-600">
                    件名
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="例：活動行動費"
                    className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 outline-none focus:border-sky-500"
                  />
                </div>
              </div>
            </section>

            {/* 宛名（請求先）・請求元（振込先） */}
            <section className="liquid-glass rounded-3xl p-4">
              <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-extrabold text-slate-600">
                      宛名（請求先）
                    </label>
                    <button
                      type="button"
                      onClick={() => openPartyModal(null, 'recipient', 'recipient')}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-900/10 px-2.5 py-1 text-xs font-extrabold text-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      新規登録
                    </button>
                  </div>
                  <select
                    value={recipientId}
                    onChange={(e) => setRecipientId(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-base font-bold text-slate-900 outline-none focus:border-sky-500"
                  >
                    <option value="">選択してください...</option>
                    {recipients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.honorific && p.honorific !== 'なし' ? `（${p.honorific}）` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-extrabold text-slate-600">
                      請求元（振込先も連動）
                    </label>
                    <button
                      type="button"
                      onClick={() => openPartyModal(null, 'sender', 'sender')}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-900/10 px-2.5 py-1 text-xs font-extrabold text-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      新規登録
                    </button>
                  </div>
                  <select
                    value={senderId}
                    onChange={(e) => setSenderId(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-base font-bold text-slate-900 outline-none focus:border-sky-500"
                  >
                    <option value="">選択してください...</option>
                    {senders.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.bankName ? `（${p.bankName}）` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* 明細 */}
            <section className="liquid-glass rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-800">明細</h2>
                <button
                  type="button"
                  onClick={() => setLines((prev) => [...prev, createEmptyLine()])}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-3 py-1.5 text-xs font-extrabold text-white transition active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  明細を追加
                </button>
              </div>

              <div className="space-y-3">
                {lines.map((line, idx) => (
                  <div
                    key={line.id}
                    className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-500">
                        明細 #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!line.name.trim()}
                          onClick={() => void handleSaveLineAsPreset(line)}
                          className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-extrabold text-sky-900 disabled:opacity-40"
                        >
                          {savedLineIds[line.id] ? (
                            <>
                              <Check className="h-3 w-3" />
                              保存済み
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3 w-3" />
                              次回用に保存
                            </>
                          )}
                        </button>
                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setLines((prev) => prev.filter((l) => l.id !== line.id))
                            }
                            aria-label="明細を削除"
                            className="rounded-full p-1 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      className={
                        itemPresets.length > 0
                          ? 'grid grid-cols-1 gap-2 min-[480px]:grid-cols-2'
                          : ''
                      }
                    >
                      {itemPresets.length > 0 && (
                        <select
                          value={line.presetId || ''}
                          onChange={(e) =>
                            handleSelectPresetForLine(line.id, e.target.value)
                          }
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-sky-500"
                        >
                          <option value="">登録済み明細から選ぶ（任意）</option>
                          {itemPresets.map((pr) => (
                            <option key={pr.id} value={pr.id}>
                              {pr.name}
                              {pr.unitPrice > 0
                                ? `（${formatYen(pr.unit * pr.unitPrice)}）`
                                : ''}
                            </option>
                          ))}
                        </select>
                      )}

                      <input
                        type="text"
                        value={line.name}
                        onChange={(e) => updateLine(line.id, { name: e.target.value })}
                        placeholder="例：活動行動費（大留奈津子）"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-sky-500"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-0.5 block text-[11px] font-bold text-slate-500">
                          数量
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={line.unit}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            updateLine(line.id, { unit: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-right text-sm font-bold text-slate-900 outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[11px] font-bold text-slate-500">
                          単価
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="1"
                          value={line.unitPrice}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            updateLine(line.id, {
                              unitPrice: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-right text-sm font-bold text-slate-900 outline-none focus:border-sky-500 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[11px] font-bold text-slate-500">
                          金額（手入力可）
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={line.amount}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => {
                            const nextAmount = Number(e.target.value) || 0;
                            updateLine(line.id, {
                              amount: nextAmount,
                              ...(line.unit === 1 ? { unitPrice: nextAmount } : {}),
                            });
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-sky-50/70 px-2.5 py-2 text-right text-sm font-extrabold text-slate-900 outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-slate-900/5 px-4 py-3 space-y-1">
                <div className="flex items-center justify-between text-sm font-bold text-slate-600">
                  <span>小計</span>
                  <span>{formatYen(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-lg font-black text-slate-900">
                  <span>合計</span>
                  <span>{formatYen(total)}</span>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2">
              {/* 振込先（選択した請求元に紐づく情報を自動表示） */}
              <section className="liquid-glass rounded-3xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-800">
                    振込先（請求元に連動）
                  </h2>
                  {sender && (
                    <button
                      type="button"
                      onClick={() => openPartyModal(sender, 'sender')}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-900/10 px-2.5 py-1 text-xs font-extrabold text-slate-800"
                    >
                      <Pencil className="h-3 w-3" />
                      請求元を編集
                    </button>
                  )}
                </div>
                {sender ? (
                  bankName || accountNumber || accountHolder ? (
                    <div className="rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs font-bold leading-relaxed text-slate-700">
                      <div>{[bankName, branchName].filter(Boolean).join('　')}</div>
                      <div>
                        {[accountType, accountNumber].filter(Boolean).join('　')}
                      </div>
                      {accountHolder && <div>{accountHolder}</div>}
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-amber-700">
                      選択中の請求元に振込先が未登録です。「請求元を編集」から登録してください。
                    </p>
                  )
                ) : (
                  <p className="text-xs font-semibold text-slate-500">
                    請求元を選択すると、紐づく振込先が自動で表示されます。
                  </p>
                )}
              </section>

              {/* 備考 */}
              <section className="liquid-glass rounded-3xl p-4 space-y-2">
                <label className="block text-sm font-extrabold text-slate-800">
                  備考
                </label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="お振込期日や補足事項など..."
                  className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
                />
              </section>
            </div>
          </div>

          {/* 請求書プレビュー兼PDF印刷シート */}
          <section className="space-y-2">
            <div className="text-xs font-extrabold text-slate-500 print:hidden">
              PDFプレビュー
            </div>
            <div
              id="invoice-print-sheet"
              data-issue-date={issueDate}
              data-subject={subject.trim()}
              data-recipient-name={recipient?.name || ''}
              data-sender-name={sender?.name || ''}
              data-total={String(total)}
              className="rounded-2xl border border-slate-300 bg-white px-7 py-6 text-black shadow-sm sm:px-16 sm:py-14 print:rounded-none print:border-0 print:p-0 print:shadow-none"
            >
              <div className="invoice-pdf-date text-right text-xs font-normal text-black sm:text-[15px]">
                {formatJapaneseDate(issueDate)}
              </div>

              <h2 className="invoice-pdf-title mt-5 text-center text-xl font-bold tracking-[0.04em] text-black sm:mt-8 sm:text-[28px]">
                請求書
              </h2>

              <div className="invoice-pdf-header-row mt-6 flex flex-col items-stretch justify-between gap-6 sm:mt-11 sm:flex-row print:flex-row">
                <div className="invoice-pdf-header-left flex flex-1 flex-col">
                  <div className="invoice-pdf-recipient inline-block min-w-[210px] self-start border-b border-black pb-0.5 text-base font-normal text-black sm:min-w-[270px] sm:text-[20px]">
                    {recipient ? formatRecipientLine(recipient) : '（宛名未選択）'}
                  </div>
                  <div className="invoice-pdf-subject mt-4 space-y-1 text-xs text-black sm:mt-7 sm:space-y-1.5 sm:text-[15px]">
                    {subject.trim() && <div>件名：{subject.trim()}</div>}
                    <div>下記のとおりご請求申しあげます。</div>
                  </div>
                  <div className="invoice-pdf-total-box mt-5 flex w-full max-w-[280px] items-baseline justify-between border-b-4 border-double border-black pb-1 sm:mt-auto sm:max-w-[350px] sm:pt-6 print:mt-auto print:pt-6">
                    <span className="invoice-pdf-total-label text-base font-bold sm:text-[21px]">
                      ご請求金額
                      <span className="invoice-pdf-total-tax ml-1 text-[11px] font-normal sm:text-[13px]">
                        （税込）
                      </span>
                    </span>
                    <span className="invoice-pdf-total-amount text-lg font-bold tabular-nums sm:text-[23px]">
                      {formatYen(total)}
                    </span>
                  </div>
                </div>

                <div className="invoice-pdf-sender w-full pt-4 text-xs leading-[1.5] text-black sm:w-[270px] sm:pt-10 sm:text-[15px] print:w-[270px] print:pt-10">
                  <div className="invoice-pdf-sender-name mb-1 text-sm font-normal sm:mb-2 sm:text-[17px]">
                    {sender?.name || '（請求元未選択）'}
                  </div>
                  {sender?.postalCode && <div>〒{sender.postalCode}</div>}
                  {sender?.address && (
                    <div className="whitespace-pre-line">{sender.address}</div>
                  )}
                  {sender?.tel && (
                    <div className="invoice-pdf-sender-tel mt-1.5 sm:mt-2.5">
                      TEL: {sender.tel}
                    </div>
                  )}
                  {sender?.email && <div>mail:{sender.email}</div>}
                </div>
              </div>

              <table className="invoice-pdf-table mt-4 w-full border-collapse text-xs text-black sm:mt-5 sm:text-[15px]">
                <thead>
                  <tr className="h-7 sm:h-9">
                    <th className="border border-black px-2.5 py-1 text-center font-normal">
                      品名
                    </th>
                    <th className="invoice-pdf-col-qty w-14 border border-black px-2.5 py-1 text-center font-normal sm:w-20">
                      数量
                    </th>
                    <th className="invoice-pdf-col-price w-20 border border-black px-2.5 py-1 text-center font-normal sm:w-28">
                      単価
                    </th>
                    <th className="invoice-pdf-col-amount w-20 border border-black px-2.5 py-1 text-center font-normal sm:w-28">
                      金額
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: Math.max(10, lines.length) }).map((_, idx) => {
                    const line = lines[idx];
                    const hasContent = Boolean(
                      line && (line.name.trim() || line.amount > 0 || line.unitPrice > 0)
                    );
                    return (
                      <tr key={line?.id || `empty-${idx}`} className="h-7 sm:h-9">
                        <td className="border border-black px-2.5 py-1">
                          {hasContent ? line.name : ''}
                        </td>
                        <td className="border border-black px-2.5 py-1 text-right tabular-nums">
                          {hasContent ? line.unit : ''}
                        </td>
                        <td className="border border-black px-2.5 py-1 text-right tabular-nums">
                          {hasContent
                            ? Math.round(line.unitPrice).toLocaleString('ja-JP')
                            : ''}
                        </td>
                        <td className="border border-black px-2.5 py-1 text-right tabular-nums">
                          {hasContent
                            ? Math.round(line.amount).toLocaleString('ja-JP')
                            : ''}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="h-7 sm:h-9">
                    <td colSpan={2} className="border-0" />
                    <td className="border border-black px-2.5 py-1 text-left">
                      小計
                    </td>
                    <td className="border border-black px-2.5 py-1 text-right tabular-nums">
                      {Math.round(subtotal).toLocaleString('ja-JP')}
                    </td>
                  </tr>
                  <tr className="h-7 sm:h-9">
                    <td colSpan={2} className="border-0" />
                    <td className="border border-black px-2.5 py-1 text-left">
                      合計
                    </td>
                    <td className="border border-black px-2.5 py-1 text-right tabular-nums">
                      {Math.round(total).toLocaleString('ja-JP')}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="invoice-pdf-bank mt-2.5 space-y-1.5 text-sm leading-[1.55] text-black sm:mt-3.5 sm:space-y-2 sm:text-[18px]">
                <div>【お振込先】</div>
                <div>
                  <div>
                    {[bankName, branchName].filter(Boolean).join('　') || '-'}
                  </div>
                  <div>
                    {[accountType, accountNumber].filter(Boolean).join('　') || '-'}
                  </div>
                  {accountHolder && <div>{accountHolder}</div>}
                </div>
              </div>

              {remarks.trim() && (
                <div className="invoice-pdf-remarks mt-4 space-y-1 text-xs leading-[1.55] text-black sm:mt-5 sm:space-y-1.5 sm:text-[15px]">
                  <div>【備考】</div>
                  <div className="whitespace-pre-wrap">{remarks.trim()}</div>
                </div>
              )}
            </div>
          </section>

          <div className="space-y-2.5 print:hidden">
            <button
              type="button"
              onClick={onPrintPdf}
              disabled={exportingPdf}
              className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl bg-sky-600 px-5 py-5 text-base font-extrabold text-white shadow-lg transition active:scale-[0.99] disabled:opacity-70"
            >
              {exportingPdf ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>PDFを作成中...</span>
                </>
              ) : (
                <>
                  <Download className="h-5 w-5" />
                  <span>PDFダウンロード</span>
                </>
              )}
            </button>

            {pdfStatusMessage && (
              <div
                role="status"
                className="flex items-center justify-center gap-2 rounded-2xl bg-sky-500/15 px-4 py-2.5 text-xs font-extrabold text-sky-900"
              >
                {exportingPdf && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{pdfStatusMessage}</span>
              </div>
            )}
          </div>
        </>
      ) : tab === 'history' ? (
        /* 出力履歴タブ：過去に作成したPDFの確認・ダウンロード・非表示・完全削除 */
        <div className="space-y-4">
          <section className="liquid-glass rounded-3xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {historySubView === 'hidden' ? (
                  <EyeOff className="h-4 w-4 text-slate-700" />
                ) : (
                  <History className="h-4 w-4 text-slate-700" />
                )}
                <h2 className="text-base font-extrabold text-slate-900">
                  {historySubView === 'hidden'
                    ? `非表示のPDF（${hiddenHistoryItems.length}）`
                    : `出力したPDF履歴（${visibleHistoryItems.length}）`}
                </h2>
              </div>
              <div className="inline-flex rounded-full bg-slate-900/10 p-0.5">
                <button
                  type="button"
                  onClick={() => setHistorySubView('visible')}
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    historySubView === 'visible'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  表示中（{visibleHistoryItems.length}）
                </button>
                <button
                  type="button"
                  onClick={() => setHistorySubView('hidden')}
                  className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    historySubView === 'hidden'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  非表示（{hiddenHistoryItems.length}）
                </button>
              </div>
            </div>

            {(historySubView === 'hidden'
              ? hiddenHistoryItems
              : visibleHistoryItems
            ).length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-bold text-slate-500">
                  {historySubView === 'hidden'
                    ? '非表示にしたPDFはありません'
                    : 'まだ保存されたPDFはありません'}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-400">
                  {historySubView === 'hidden'
                    ? '表示中の一覧で「削除」を押すと、まずここに移動します。'
                    : '「作成」タブで「PDFダウンロード」を押すと、ここに自動で格納されます。'}
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {(historySubView === 'hidden'
                  ? hiddenHistoryItems
                  : visibleHistoryItems
                ).map((item) => {
                  const created = new Date(item.createdAt);
                  const createdLabel = `${created.getFullYear()}/${String(
                    created.getMonth() + 1
                  ).padStart(2, '0')}/${String(created.getDate()).padStart(
                    2,
                    '0'
                  )} ${String(created.getHours()).padStart(2, '0')}:${String(
                    created.getMinutes()
                  ).padStart(2, '0')}`;

                  return (
                    <li
                      key={item.id}
                      className="rounded-2xl bg-white/85 p-3.5 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-extrabold text-sky-900">
                              {formatJapaneseDate(item.issueDate)}
                            </span>
                            <span className="text-[11px] font-bold text-slate-400">
                              {createdLabel}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-sm font-black text-slate-900">
                            {item.recipientName || '（宛名未指定）'}
                          </div>
                          <div className="truncate text-xs font-semibold text-slate-600">
                            {item.subject || '請求書'}
                            {item.senderName ? ` ／ ${item.senderName}` : ''}
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span className="min-w-0 truncate rounded-lg bg-slate-900/5 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                              {item.filename}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setRenameTargetHistory(item);
                                setRenameValue(item.filename.replace(/\.pdf$/i, ''));
                              }}
                              aria-label="ファイル名を変更"
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900/10 px-2 py-0.5 text-[11px] font-extrabold text-slate-700 transition hover:bg-slate-900/15"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>名前変更</span>
                            </button>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-base font-black tabular-nums text-slate-900">
                            {formatYen(item.total)}
                          </div>
                        </div>
                      </div>

                      {historySubView === 'hidden' ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            disabled={restoringHistoryId === item.id}
                            onClick={() => {
                              setRestoringHistoryId(item.id);
                              void onToggleHistoryHidden(item, false).finally(() =>
                                setRestoringHistoryId(null)
                              );
                            }}
                            className="flex items-center justify-center gap-1 rounded-xl bg-slate-900/10 px-2 py-2 text-xs font-extrabold text-slate-800 transition active:scale-95 disabled:opacity-60"
                          >
                            {restoringHistoryId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" />
                            )}
                            <span>元に戻す</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetHistory(item)}
                            className="flex items-center justify-center gap-1 rounded-xl bg-rose-600 px-2 py-2 text-xs font-extrabold text-white transition active:scale-95"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>完全に削除</span>
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-1.5">
                          <a
                            href={item.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-1 rounded-xl bg-sky-600 px-2 py-2 text-xs font-extrabold text-white transition active:scale-95"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>見る</span>
                          </a>
                          <button
                            type="button"
                            disabled={downloadingHistoryId === item.id}
                            onClick={async () => {
                              setDownloadingHistoryId(item.id);
                              try {
                                const res = await fetch(item.pdfUrl);
                                if (!res.ok) throw new Error('fetch failed');
                                const blob = await res.blob();
                                await deliverPdfBlob(blob, item.filename);
                              } catch {
                                window.open(item.pdfUrl, '_blank', 'noopener,noreferrer');
                              } finally {
                                setDownloadingHistoryId(null);
                              }
                            }}
                            className="flex items-center justify-center gap-1 rounded-xl bg-sky-500/15 px-2 py-2 text-xs font-extrabold text-sky-900 transition active:scale-95 disabled:opacity-60"
                          >
                            {downloadingHistoryId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            <span>保存</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setHideTargetHistory(item)}
                            className="flex items-center justify-center gap-1 rounded-xl bg-rose-500/10 px-2 py-2 text-xs font-extrabold text-rose-700 transition active:scale-95"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>削除</span>
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : tab === 'parties' ? (
        /* 振込元･先タブ：請求先（宛名）と請求元（振込先）を別テーブルで管理 */
        <div className="space-y-4">
          {/* 請求先（宛名）テーブル */}
          <section className="liquid-glass rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-emerald-700" />
                <h2 className="text-base font-extrabold text-slate-900">
                  請求先（宛名）（{recipients.length}）
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openPartyModal(null, null, 'recipient')}
                className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-3 py-1.5 text-xs font-extrabold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                請求先を追加
              </button>
            </div>

            {recipients.length === 0 ? (
              <p className="py-4 text-center text-sm font-semibold text-slate-500">
                まだ請求先の登録がありません
              </p>
            ) : (
              <ul className="space-y-2">
                {recipients.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-start justify-between gap-2 rounded-2xl bg-white/80 p-3"
                  >
                    <div className="min-w-0 text-xs">
                      <div className="text-sm font-extrabold text-slate-900">
                        {p.name}
                        {p.honorific && p.honorific !== 'なし'
                          ? `（${p.honorific}）`
                          : ''}
                      </div>
                      {p.address && (
                        <div className="text-slate-600">
                          {p.postalCode ? `〒${p.postalCode} ` : ''}
                          {p.address}
                        </div>
                      )}
                      {p.tel && (
                        <div className="text-slate-500">TEL: {p.tel}</div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openPartyModal(p, null, 'recipient')}
                        aria-label="編集"
                        className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetParty(p)}
                        aria-label="削除"
                        className="rounded-xl p-2 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 請求元（振込先あり）テーブル */}
          <section className="liquid-glass rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-sky-700" />
                <h2 className="text-base font-extrabold text-slate-900">
                  請求元（振込先）（{senders.length}）
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openPartyModal(null, null, 'sender')}
                className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-3 py-1.5 text-xs font-extrabold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                請求元を追加
              </button>
            </div>

            {senders.length === 0 ? (
              <p className="py-4 text-center text-sm font-semibold text-slate-500">
                まだ請求元の登録がありません
              </p>
            ) : (
              <ul className="space-y-2">
                {senders.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-start justify-between gap-2 rounded-2xl bg-white/80 p-3"
                  >
                    <div className="min-w-0 text-xs">
                      <div className="text-sm font-extrabold text-slate-900">
                        {p.name}
                        {p.honorific && p.honorific !== 'なし'
                          ? `（${p.honorific}）`
                          : ''}
                      </div>
                      {p.address && (
                        <div className="text-slate-600">
                          {p.postalCode ? `〒${p.postalCode} ` : ''}
                          {p.address}
                        </div>
                      )}
                      {p.bankName && (
                        <div className="mt-0.5 font-semibold text-sky-800">
                          振込先: {p.bankName} {p.branchName} {p.accountType}{' '}
                          {p.accountNumber} {p.accountHolder}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openPartyModal(p, null, 'sender')}
                        aria-label="編集"
                        className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetParty(p)}
                        aria-label="削除"
                        className="rounded-xl p-2 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        /* 明細タブ：明細プリセットの管理 */
        <div className="space-y-4">
          <section className="liquid-glass rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">
                明細プリセット（{itemPresets.length}）
              </h2>
              <button
                type="button"
                onClick={() => openPresetModal(null)}
                className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-3 py-1.5 text-xs font-extrabold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                追加
              </button>
            </div>

            {itemPresets.length === 0 ? (
              <p className="py-4 text-center text-sm font-semibold text-slate-500">
                まだ登録がありません
              </p>
            ) : (
              <ul className="space-y-2">
                {itemPresets.map((pr) => (
                  <li
                    key={pr.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white/80 p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-slate-900">
                        {pr.name}
                      </div>
                      <div className="text-xs font-semibold text-slate-500">
                        単位 {pr.unit} × {formatYen(pr.unitPrice)} ＝{' '}
                        <span className="font-extrabold text-slate-800">
                          {formatYen(pr.unit * pr.unitPrice)}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openPresetModal(pr)}
                        aria-label="編集"
                        className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetPreset(pr)}
                        aria-label="削除"
                        className="rounded-xl p-2 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* 請求先・請求元（振込先） 登録・編集モーダル */}
      <FloatingModal
        open={partyModalOpen}
        onClose={() => setPartyModalOpen(false)}
        title={
          editingParty
            ? pRole === 'sender'
              ? '請求元（振込先）を編集'
              : '請求先（宛名）を編集'
            : pRole === 'sender'
              ? '請求元（振込先）を登録'
              : '請求先（宛名）を登録'
        }
      >
        <form onSubmit={handleSubmitParty} className="space-y-3">
          {/* 請求先 / 請求元の区分切替 */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-900/10 p-1">
            <button
              type="button"
              onClick={() => setPRole('recipient')}
              className={`rounded-xl py-2 text-xs font-extrabold transition ${
                pRole === 'recipient'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              請求先（宛名）
            </button>
            <button
              type="button"
              onClick={() => setPRole('sender')}
              className={`rounded-xl py-2 text-xs font-extrabold transition ${
                pRole === 'sender'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              請求元（振込先）
            </button>
          </div>

          <div className="grid grid-cols-[1fr_5.5rem] gap-2">
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-600">
                名称・氏名
              </label>
              <input
                type="text"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder={
                  pRole === 'sender'
                    ? '例：望月真美'
                    : '例：RAYTUS合同会社 / 株式会社〇〇'
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-600">
                敬称
              </label>
              <select
                value={pHonorific}
                onChange={(e) =>
                  setPHonorific(e.target.value as InvoiceHonorific)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-sky-500"
              >
                <option value="様">様</option>
                <option value="御中">御中</option>
                <option value="なし">なし</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={pPostal}
              onChange={(e) => setPPostal(e.target.value)}
              placeholder="郵便番号（例：794-0823）"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
            />
            <input
              type="text"
              value={pTel}
              onChange={(e) => setPTel(e.target.value)}
              placeholder="TEL"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
            />
          </div>
          <input
            type="text"
            value={pAddress}
            onChange={(e) => setPAddress(e.target.value)}
            placeholder="住所"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
          <input
            type="email"
            value={pEmail}
            onChange={(e) => setPEmail(e.target.value)}
            placeholder="メールアドレス（任意）"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
          />

          {pRole === 'sender' && (
            <div className="border-t border-slate-200 pt-2">
              <div className="mb-1.5 text-xs font-extrabold text-slate-600">
                振込先口座情報
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={pBankName}
                  onChange={(e) => setPBankName(e.target.value)}
                  placeholder="金融機関"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
                />
                <input
                  type="text"
                  value={pBranchName}
                  onChange={(e) => setPBranchName(e.target.value)}
                  placeholder="支店名"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
                />
                <select
                  value={pAccountType}
                  onChange={(e) =>
                    setPAccountType(e.target.value as '普通' | '当座')
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
                >
                  <option value="普通">普通</option>
                  <option value="当座">当座</option>
                </select>
                <input
                  type="text"
                  value={pAccountNumber}
                  onChange={(e) => setPAccountNumber(e.target.value)}
                  placeholder="口座番号"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
                />
              </div>
              <input
                type="text"
                value={pAccountHolder}
                onChange={(e) => setPAccountHolder(e.target.value)}
                placeholder="口座名義（カナ）"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={savingParty}
            className="w-full rounded-2xl bg-sky-600 px-4 py-3.5 text-base font-extrabold text-white disabled:opacity-50"
          >
            {savingParty ? '保存中...' : '保存する'}
          </button>
        </form>
      </FloatingModal>

      {/* 明細プリセット編集モーダル */}
      <FloatingModal
        open={presetModalOpen}
        onClose={() => setPresetModalOpen(false)}
        title={editingPreset ? '明細プリセットを編集' : '明細プリセットを追加'}
      >
        <form onSubmit={handleSubmitPreset} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-extrabold text-slate-600">
              内容・品名
            </label>
            <input
              type="text"
              required
              value={prName}
              onChange={(e) => setPrName(e.target.value)}
              placeholder="例：活動行動費（大留奈津子）"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-sky-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-600">
                単位
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={prUnit}
                onChange={(e) => setPrUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-right text-sm font-bold text-slate-900 outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-600">
                単価
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={prUnitPrice}
                onChange={(e) => setPrUnitPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-right text-sm font-bold text-slate-900 outline-none focus:border-sky-500 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingPreset}
            className="w-full rounded-2xl bg-sky-600 px-4 py-3.5 text-base font-extrabold text-white disabled:opacity-50"
          >
            {savingPreset ? '保存中...' : '保存する'}
          </button>
        </form>
      </FloatingModal>

      {/* PDFファイル名変更モーダル */}
      <FloatingModal
        open={Boolean(renameTargetHistory)}
        onClose={() => {
          if (!renamingHistory) setRenameTargetHistory(null);
        }}
        title="PDFファイル名を変更"
        variant="center"
      >
        {renameTargetHistory && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!renameValue.trim() || renamingHistory) return;
              const target = renameTargetHistory;
              setRenamingHistory(true);
              void onRenameHistoryItem(target, renameValue)
                .then(() => setRenameTargetHistory(null))
                .finally(() => setRenamingHistory(false));
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-600">
                ファイル名
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  required
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  placeholder="例：請求書 望月真実（RAYTUS合同会社）20261219"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-sky-500"
                />
                <span className="shrink-0 text-xs font-extrabold text-slate-500">
                  .pdf
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={renamingHistory}
                onClick={() => setRenameTargetHistory(null)}
                className="rounded-2xl bg-slate-900/10 px-4 py-3 text-sm font-extrabold text-slate-800 transition active:scale-[0.98] disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={renamingHistory || !renameValue.trim()}
                className="rounded-2xl bg-sky-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-50"
              >
                {renamingHistory ? '保存中...' : '保存する'}
              </button>
            </div>
          </form>
        )}
      </FloatingModal>

      {/* PDF非表示（1段階目の削除）確認モーダル */}
      <FloatingModal
        open={Boolean(hideTargetHistory)}
        onClose={() => {
          if (!hidingHistory) setHideTargetHistory(null);
        }}
        title="PDFを非表示にする"
        variant="center"
      >
        {hideTargetHistory && (
          <div className="space-y-4">
            <p className="text-sm font-bold leading-relaxed text-slate-700">
              このPDFを履歴一覧から非表示にしますか？「非表示」タブから元に戻したり、完全に削除したりできます。
            </p>
            <div className="rounded-2xl bg-slate-900/5 px-3.5 py-2.5 text-xs font-semibold text-slate-600">
              <div className="font-extrabold text-slate-900">
                {hideTargetHistory.recipientName || '（宛名未指定）'}
              </div>
              <div className="mt-0.5">
                {formatJapaneseDate(hideTargetHistory.issueDate)} ／{' '}
                {formatYen(hideTargetHistory.total)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={hidingHistory}
                onClick={() => setHideTargetHistory(null)}
                className="rounded-2xl bg-slate-900/10 px-4 py-3 text-sm font-extrabold text-slate-800 transition active:scale-[0.98] disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={hidingHistory}
                onClick={() => {
                  const target = hideTargetHistory;
                  setHidingHistory(true);
                  void onToggleHistoryHidden(target, true)
                    .then(() => setHideTargetHistory(null))
                    .finally(() => setHidingHistory(false));
                }}
                className="rounded-2xl bg-sky-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-50"
              >
                {hidingHistory ? '処理中...' : '非表示にする'}
              </button>
            </div>
          </div>
        )}
      </FloatingModal>

      {/* PDF完全削除（2段階目の削除）確認モーダル */}
      <FloatingModal
        open={Boolean(deleteTargetHistory)}
        onClose={() => {
          if (!deletingHistory) setDeleteTargetHistory(null);
        }}
        title="PDFを完全に削除"
        variant="center"
      >
        {deleteTargetHistory && (
          <div className="space-y-4">
            <p className="text-sm font-bold leading-relaxed text-slate-700">
              この保存済みPDFを完全に削除しますか？削除すると元に戻せません。
            </p>
            <div className="rounded-2xl bg-slate-900/5 px-3.5 py-2.5 text-xs font-semibold text-slate-600">
              <div className="font-extrabold text-slate-900">
                {deleteTargetHistory.recipientName || '（宛名未指定）'}
              </div>
              <div className="mt-0.5">
                {formatJapaneseDate(deleteTargetHistory.issueDate)} ／{' '}
                {formatYen(deleteTargetHistory.total)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deletingHistory}
                onClick={() => setDeleteTargetHistory(null)}
                className="rounded-2xl bg-slate-900/10 px-4 py-3 text-sm font-extrabold text-slate-800 transition active:scale-[0.98] disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={deletingHistory}
                onClick={() => {
                  const target = deleteTargetHistory;
                  setDeletingHistory(true);
                  void onDeleteHistoryItem(target)
                    .then(() => setDeleteTargetHistory(null))
                    .finally(() => setDeletingHistory(false));
                }}
                className="rounded-2xl bg-rose-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-50"
              >
                {deletingHistory ? '削除中...' : '完全に削除する'}
              </button>
            </div>
          </div>
        )}
      </FloatingModal>

      <DeleteConfirmModal
        open={Boolean(deleteTargetParty)}
        title="宛名・請求元の削除"
        description="この登録情報を削除しますか？削除すると元に戻せません。"
        itemName={deleteTargetParty?.name}
        deleting={deletingParty}
        onCancel={() => {
          if (!deletingParty) setDeleteTargetParty(null);
        }}
        onConfirm={() => {
          if (!deleteTargetParty || deletingParty) return;
          const target = deleteTargetParty;
          setDeletingParty(true);
          void onDeleteParty(target.id)
            .then(() => setDeleteTargetParty(null))
            .finally(() => setDeletingParty(false));
        }}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTargetPreset)}
        title="明細プリセットの削除"
        description="この明細プリセットを削除しますか？削除すると元に戻せません。"
        itemName={deleteTargetPreset?.name}
        deleting={deletingPreset}
        onCancel={() => {
          if (!deletingPreset) setDeleteTargetPreset(null);
        }}
        onConfirm={() => {
          if (!deleteTargetPreset || deletingPreset) return;
          const target = deleteTargetPreset;
          setDeletingPreset(true);
          void onDeleteItemPreset(target.id)
            .then(() => setDeleteTargetPreset(null))
            .finally(() => setDeletingPreset(false));
        }}
      />
    </div>
  );
}
