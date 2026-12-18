import { compressImageToJpeg } from './albumService';
import { auth } from './firebase';
import { fileToBase64 } from './receiptApi';
import type { CategoryConfig, OwnerType, PaymentSource, TransactionType } from '../types/accounting';
import type { TodoAssignee, TodoPriority } from '../types/todo';
import type { WishlistAuthor, WishlistCategory } from '../types/wishlist';

export interface GeminiTodoDraft {
  action: 'add_todo';
  title: string;
  dueDate?: string;
  assignee: TodoAssignee;
  priority: TodoPriority;
  memo?: string;
}

export interface GeminiCalendarDraft {
  action: 'add_calendar_event';
  title: string;
  date: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  location?: string;
  memo?: string;
}

export interface GeminiWishlistDraft {
  action: 'add_wishlist_item';
  title: string;
  category: WishlistCategory;
  priceEstimate?: number;
  addedBy: WishlistAuthor;
  memo?: string;
}

export interface GeminiTransactionDraft {
  action: 'add_transaction';
  title: string;
  amount: number;
  type: TransactionType;
  date: string;
  categoryId: string;
  owner: OwnerType;
  paymentSource: PaymentSource;
  taxRate: number;
  memo?: string;
}

export interface GeminiInvoiceDraft {
  action: 'create_invoice';
  senderName?: string;
  recipientName?: string;
  subject: string;
  itemName: string;
  amount: number;
  unit: number;
  issueDate: string;
  remarks?: string;
}

export type GeminiTaskDraft =
  | GeminiTodoDraft
  | GeminiCalendarDraft
  | GeminiWishlistDraft
  | GeminiTransactionDraft
  | GeminiInvoiceDraft;

export interface GeminiDeleteDraft {
  action:
    | 'delete_todo'
    | 'delete_calendar_event'
    | 'delete_wishlist_item'
    | 'delete_transaction';
  targetId: string;
  title: string;
  subtitle?: string;
}

export type GeminiAppActionDraft = GeminiTaskDraft | GeminiDeleteDraft;

export type GeminiAssistantResponse =
  | {
      status: 'matched';
      draft: GeminiTaskDraft;
    }
  | {
      status: 'none';
      message: string;
    };

export type GeminiMediaMode = 'summary' | 'deep_dive';

export interface GeminiMediaAnalysisResult {
  title: string;
  analysis: string;
  mode: GeminiMediaMode;
}

export function getTodayJst(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function parseAddDraftFromToolCall(params: {
  name: string;
  args: Record<string, unknown>;
  currentRole: 'kazuhiro' | 'yu';
  categories: CategoryConfig[];
}): GeminiTaskDraft | null {
  const { name, args, currentRole, categories } = params;
  const todayDate = getTodayJst();

  if (name === 'add_todo') {
    const assigneeRaw = String(args.assignee || 'shared');
    const assignee: TodoAssignee =
      assigneeRaw === 'kazuhiro' || assigneeRaw === 'yu' ? assigneeRaw : 'shared';
    const priorityRaw = String(args.priority || 'normal');
    const priority: TodoPriority =
      priorityRaw === 'high' || priorityRaw === 'low' ? priorityRaw : 'normal';
    return {
      action: 'add_todo',
      title: String(args.title || '').trim(),
      dueDate: typeof args.dueDate === 'string' && args.dueDate ? args.dueDate : undefined,
      assignee,
      priority,
      memo: typeof args.memo === 'string' && args.memo ? args.memo : undefined,
    };
  }

  if (name === 'add_calendar_event') {
    const allDay = Boolean(args.allDay);
    return {
      action: 'add_calendar_event',
      title: String(args.title || '').trim(),
      date: typeof args.date === 'string' && args.date ? args.date : todayDate,
      allDay,
      startTime:
        !allDay && typeof args.startTime === 'string' && args.startTime
          ? args.startTime
          : undefined,
      endTime:
        !allDay && typeof args.endTime === 'string' && args.endTime
          ? args.endTime
          : undefined,
      location: typeof args.location === 'string' && args.location ? args.location : undefined,
      memo: typeof args.memo === 'string' && args.memo ? args.memo : undefined,
    };
  }

  if (name === 'add_wishlist_item') {
    const catRaw = String(args.category || 'other');
    const category: WishlistCategory =
      catRaw === 'item' ||
      catRaw === 'place' ||
      catRaw === 'food' ||
      catRaw === 'experience'
        ? catRaw
        : 'other';
    const addedByRaw = String(args.addedBy || currentRole);
    const addedBy: WishlistAuthor =
      addedByRaw === 'kazuhiro' || addedByRaw === 'yu' || addedByRaw === 'shared'
        ? addedByRaw
        : currentRole;
    const priceNum = Number(args.priceEstimate);
    return {
      action: 'add_wishlist_item',
      title: String(args.title || '').trim(),
      category,
      priceEstimate: Number.isFinite(priceNum) && priceNum > 0 ? Math.round(priceNum) : undefined,
      addedBy,
      memo: typeof args.memo === 'string' && args.memo ? args.memo : undefined,
    };
  }

  if (name === 'add_transaction') {
    const txType: TransactionType = args.type === 'income' ? 'income' : 'expense';
    const ownerRaw = String(args.owner || 'shared');
    const owner: OwnerType =
      ownerRaw === 'kazuhiro' || ownerRaw === 'yu' ? ownerRaw : 'shared';
    const sourceRaw = String(args.paymentSource || 'shared_pool');
    const paymentSource: PaymentSource =
      sourceRaw === 'kazuhiro' || sourceRaw === 'yu' ? sourceRaw : 'shared_pool';
    const amountNum = Number(args.amount);
    const taxNum = Number(args.taxRate);
    const fallbackCat =
      categories.find((c) => c.type === txType)?.id ||
      categories[0]?.id ||
      'cat-supplies';
    const requestedCat = String(args.categoryId || '');
    const categoryId = categories.some(
      (c) => c.id === requestedCat && c.type === txType
    )
      ? requestedCat
      : fallbackCat;

    return {
      action: 'add_transaction',
      title: String(args.title || '').trim(),
      amount: Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum) : 0,
      type: txType,
      date: typeof args.date === 'string' && args.date ? args.date : todayDate,
      categoryId,
      owner,
      paymentSource,
      taxRate: taxNum === 8 || taxNum === 0 ? taxNum : 10,
      memo: typeof args.memo === 'string' && args.memo ? args.memo : undefined,
    };
  }

  if (name === 'create_invoice') {
    const itemName = String(args.itemName || '').trim();
    const subject = String(args.subject || '').trim() || itemName || '活動行動費';
    const amountNum = Number(args.amount);
    const unitNum = Number(args.unit);
    const unit = Number.isFinite(unitNum) && unitNum > 0 ? unitNum : 1;
    return {
      action: 'create_invoice',
      senderName:
        typeof args.senderName === 'string' && args.senderName.trim()
          ? args.senderName.trim()
          : undefined,
      recipientName:
        typeof args.recipientName === 'string' && args.recipientName.trim()
          ? args.recipientName.trim()
          : undefined,
      subject,
      itemName: itemName || subject,
      amount: Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum) : 0,
      unit,
      issueDate:
        typeof args.issueDate === 'string' && args.issueDate
          ? args.issueDate
          : todayDate,
      remarks:
        typeof args.remarks === 'string' && args.remarks.trim()
          ? args.remarks.trim()
          : undefined,
    };
  }

  return null;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('Gemini AI を利用するにはログインが必要です。');
  }
  const idToken = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export async function interpretVoiceTask(params: {
  transcript: string;
  currentRole: 'kazuhiro' | 'yu';
  categories: CategoryConfig[];
}): Promise<GeminiAssistantResponse> {
  const headers = await getAuthHeaders();
  const todayDate = getTodayJst();

  const res = await fetch('/api/gemini-assistant', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      transcript: params.transcript,
      todayDate,
      currentRole: params.currentRole,
      categories: params.categories.map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
      })),
    }),
  });

  if (!res.ok) {
    const errData = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errData?.error || `AI解析エラー (${res.status})`);
  }

  const data = (await res.json()) as {
    action: string;
    args?: Record<string, unknown>;
    message?: string;
  };

  const args = data.args || {};

  if (data.action === 'add_todo') {
    const assigneeRaw = String(args.assignee || 'shared');
    const assignee: TodoAssignee =
      assigneeRaw === 'kazuhiro' || assigneeRaw === 'yu' ? assigneeRaw : 'shared';
    const priorityRaw = String(args.priority || 'normal');
    const priority: TodoPriority =
      priorityRaw === 'high' || priorityRaw === 'low' ? priorityRaw : 'normal';
    return {
      status: 'matched',
      draft: {
        action: 'add_todo',
        title: String(args.title || params.transcript).trim(),
        dueDate: typeof args.dueDate === 'string' && args.dueDate ? args.dueDate : undefined,
        assignee,
        priority,
        memo: typeof args.memo === 'string' && args.memo ? args.memo : undefined,
      },
    };
  }

  if (data.action === 'add_calendar_event') {
    const allDay = Boolean(args.allDay);
    return {
      status: 'matched',
      draft: {
        action: 'add_calendar_event',
        title: String(args.title || params.transcript).trim(),
        date: typeof args.date === 'string' && args.date ? args.date : todayDate,
        allDay,
        startTime:
          !allDay && typeof args.startTime === 'string' && args.startTime
            ? args.startTime
            : undefined,
        endTime:
          !allDay && typeof args.endTime === 'string' && args.endTime
            ? args.endTime
            : undefined,
        location: typeof args.location === 'string' && args.location ? args.location : undefined,
        memo: typeof args.memo === 'string' && args.memo ? args.memo : undefined,
      },
    };
  }

  if (data.action === 'add_wishlist_item') {
    const catRaw = String(args.category || 'other');
    const category: WishlistCategory =
      catRaw === 'item' ||
      catRaw === 'place' ||
      catRaw === 'food' ||
      catRaw === 'experience'
        ? catRaw
        : 'other';
    const addedByRaw = String(args.addedBy || params.currentRole);
    const addedBy: WishlistAuthor =
      addedByRaw === 'kazuhiro' || addedByRaw === 'yu' || addedByRaw === 'shared'
        ? addedByRaw
        : params.currentRole;
    const priceNum = Number(args.priceEstimate);
    return {
      status: 'matched',
      draft: {
        action: 'add_wishlist_item',
        title: String(args.title || params.transcript).trim(),
        category,
        priceEstimate: Number.isFinite(priceNum) && priceNum > 0 ? Math.round(priceNum) : undefined,
        addedBy,
        memo: typeof args.memo === 'string' && args.memo ? args.memo : undefined,
      },
    };
  }

  if (data.action === 'add_transaction') {
    const txType: TransactionType = args.type === 'income' ? 'income' : 'expense';
    const ownerRaw = String(args.owner || 'shared');
    const owner: OwnerType =
      ownerRaw === 'kazuhiro' || ownerRaw === 'yu' ? ownerRaw : 'shared';
    const sourceRaw = String(args.paymentSource || 'shared_pool');
    const paymentSource: PaymentSource =
      sourceRaw === 'kazuhiro' || sourceRaw === 'yu' ? sourceRaw : 'shared_pool';
    const amountNum = Number(args.amount);
    const taxNum = Number(args.taxRate);
    const fallbackCat =
      params.categories.find((c) => c.type === txType)?.id ||
      params.categories[0]?.id ||
      'cat-supplies';
    const requestedCat = String(args.categoryId || '');
    const categoryId = params.categories.some((c) => c.id === requestedCat)
      ? requestedCat
      : fallbackCat;

    return {
      status: 'matched',
      draft: {
        action: 'add_transaction',
        title: String(args.title || params.transcript).trim(),
        amount: Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum) : 0,
        type: txType,
        date: typeof args.date === 'string' && args.date ? args.date : todayDate,
        categoryId,
        owner,
        paymentSource,
        taxRate: taxNum === 8 || taxNum === 0 ? taxNum : 10,
        memo: typeof args.memo === 'string' && args.memo ? args.memo : undefined,
      },
    };
  }

  return {
    status: 'none',
    message:
      data.message ||
      '操作を特定できませんでした。もう少し具体的に話しかけるか入力してみてください。',
  };
}

const MAX_VIDEO_FILE_BYTES = 16 * 1024 * 1024; // 16MB

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('メディアの読み込みに失敗しました'));
    reader.readAsDataURL(blob);
  });
}

export async function analyzeMediaWithGemini(params: {
  file: File;
  mode: GeminiMediaMode;
  customQuestion?: string;
}): Promise<GeminiMediaAnalysisResult> {
  const headers = await getAuthHeaders();
  const isVideo = params.file.type.startsWith('video/');

  let base64 = '';
  let mimeType = params.file.type || 'image/jpeg';

  if (isVideo) {
    if (params.file.size > MAX_VIDEO_FILE_BYTES) {
      throw new Error(
        '動画サイズが大きすぎます（上限16MB）。短めの動画を選んでください。'
      );
    }
    const encoded = await fileToBase64(params.file);
    base64 = encoded.base64;
    mimeType = encoded.mimeType || 'video/mp4';
  } else {
    try {
      const compressedBlob = await compressImageToJpeg(params.file, 1600, 0.85);
      base64 = await blobToBase64(compressedBlob);
      mimeType = 'image/jpeg';
    } catch {
      const encoded = await fileToBase64(params.file);
      base64 = encoded.base64;
      mimeType = encoded.mimeType || 'image/jpeg';
    }
  }

  const res = await fetch('/api/gemini-media-analyze', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      mediaBase64: base64,
      mimeType,
      mode: params.mode,
      customQuestion: params.customQuestion?.trim() || undefined,
    }),
  });

  if (!res.ok) {
    const errData = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errData?.error || `AI分析エラー (${res.status})`);
  }

  return (await res.json()) as GeminiMediaAnalysisResult;
}
