import type { AccountingSettings, AppModuleMeta, CategoryConfig, TaxRateConfig, TransactionRecord } from '../types/accounting';
import type { TodoAssignee, TodoItem, TodoPriority } from '../types/todo';

export const APP_MODULES: AppModuleMeta[] = [
  {
    id: 'welcome',
    name: 'ホーム',
    subtitle: 'ウェルカム・できること一覧',
  },
  {
    id: 'accounting',
    name: '収支・会計',
    subtitle: 'プール管理・確定申告・法人対応',
  },
  {
    id: 'invoice',
    name: '請求書',
    subtitle: '宛先・明細管理・PDF出力',
  },
  {
    id: 'todo',
    name: 'ふたりToDo',
    subtitle: '共有タスク・買い物・やること',
  },
  {
    id: 'wishlist',
    name: 'ウィッシュリスト',
    subtitle: 'ほしいモノ・行きたい場所',
  },
  {
    id: 'shared_space',
    name: '共有スペース',
    subtitle: 'ファイル・リンク・メモ共有',
  },
  {
    id: 'calendar',
    name: 'カレンダー',
    subtitle: 'iCloudカレンダー共有・予定管理',
  },
  {
    id: 'album',
    name: 'アルバム',
    subtitle: 'ふたりの写真・イベント連携',
  },
  {
    id: 'messages',
    name: 'メッセージ',
    subtitle: 'ふたりのチャット・ファイル共有',
  },
  {
    id: 'meals',
    name: '食事・カロリー',
    subtitle: '写真からAI栄養分析・日毎集計',
  },
  {
    id: 'consulting',
    name: '実践スタジオ',
    subtitle: 'セミナー実践・商品設計・2週間ログ',
  },
  {
    id: 'guide',
    name: 'Mac & iPhoneガイド',
    subtitle: 'フォルダ・ショートカット・困ったとき',
  },
  {
    id: 'pspo',
    name: 'P・SPOナビ',
    subtitle: '店舗マップ・CarPlayナビ・検定クイズ',
  },
  {
    id: 'gemini_history',
    name: 'Gemini履歴',
    subtitle: 'Live会話のやりとりログ',
  },
  {
    id: 'passkey_hub',
    name: '設定',
    subtitle: 'Passkey・ログアウト・アプリ更新',
  },
];

export const DEFAULT_TAX_RATES: TaxRateConfig[] = [
  { id: 'tax-10', label: '10%（標準）', rate: 10, isDefault: true },
  { id: 'tax-8', label: '8%（軽減）', rate: 8 },
  { id: 'tax-0', label: '0%（非課税）', rate: 0 },
];

export const DEFAULT_CATEGORIES: CategoryConfig[] = [
  {
    id: 'cat-sales',
    name: '売上・報酬',
    type: 'income',
    personalAccount: '売上高',
    corporateAccount: '売上高',
    color: '#0ea5e9',
  },
  {
    id: 'cat-other-income',
    name: '雑収入',
    type: 'income',
    personalAccount: '雑収入',
    corporateAccount: '雑収入',
    color: '#10b981',
  },
  {
    id: 'cat-supplies',
    name: '消耗品・機材',
    type: 'expense',
    personalAccount: '消耗品費',
    corporateAccount: '消耗品費',
    color: '#6366f1',
  },
  {
    id: 'cat-travel',
    name: '交通・移動',
    type: 'expense',
    personalAccount: '旅費交通費',
    corporateAccount: '旅費交通費',
    color: '#f59e0b',
  },
  {
    id: 'cat-meeting',
    name: '打合せ・飲食',
    type: 'expense',
    personalAccount: '会議費',
    corporateAccount: '会議費',
    color: '#ec4899',
  },
  {
    id: 'cat-comm',
    name: '通信・サーバー',
    type: 'expense',
    personalAccount: '通信費',
    corporateAccount: '通信費',
    color: '#8b5cf6',
  },
  {
    id: 'cat-outsource',
    name: '外注・委託',
    type: 'expense',
    personalAccount: '外注工賃',
    corporateAccount: '外注費',
    color: '#14b8a6',
  },
];

export const DEFAULT_SETTINGS: AccountingSettings = {
  mode: 'personal',
  categories: DEFAULT_CATEGORIES,
  taxRates: DEFAULT_TAX_RATES,
};

export const OWNER_LABELS: Record<'kazuhiro' | 'yu' | 'shared', string> = {
  shared: '共通プール',
  kazuhiro: 'かずひろ',
  yu: 'ゆう',
};

export const SOURCE_LABELS: Record<'shared_pool' | 'kazuhiro' | 'yu', string> = {
  shared_pool: '共通口座',
  kazuhiro: 'かずひろ立替',
  yu: 'ゆう立替',
};

export const PREVIEW_TRANSACTIONS: TransactionRecord[] = [
  {
    id: 'demo-1',
    date: '2026-12-10',
    type: 'income',
    title: 'Web制作案件 12月分',
    amount: 330000,
    taxRate: 10,
    isQualifiedInvoice: true,
    categoryId: 'cat-sales',
    owner: 'shared',
    paymentSource: 'shared_pool',
    status: 'confirmed',
    createdBy: 'kazuhiro',
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'demo-2',
    date: '2026-12-09',
    type: 'expense',
    title: 'スターバックス 打合せ',
    amount: 1480,
    taxRate: 10,
    isQualifiedInvoice: true,
    categoryId: 'cat-meeting',
    owner: 'yu',
    paymentSource: 'yu',
    status: 'pending',
    aiConfidence: 0.94,
    createdBy: 'yu',
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 86400000,
  },
  {
    id: 'demo-3',
    date: '2026-12-05',
    type: 'expense',
    title: 'Cloudflare / ドメイン更新',
    amount: 4200,
    taxRate: 10,
    isQualifiedInvoice: false,
    categoryId: 'cat-comm',
    owner: 'shared',
    paymentSource: 'shared_pool',
    status: 'confirmed',
    createdBy: 'kazuhiro',
    createdAt: Date.now() - 86400000 * 5,
    updatedAt: Date.now() - 86400000 * 5,
  },
];

export const TODO_ASSIGNEE_LABELS: Record<TodoAssignee, string> = {
  shared: 'ふたり',
  kazuhiro: 'かずひろ',
  yu: 'ゆう',
};

export const TODO_PRIORITY_LABELS: Record<TodoPriority, string> = {
  high: '優先・高',
  normal: '通常',
  low: '低め',
};

export const PREVIEW_TODOS: TodoItem[] = [
  {
    id: 'todo-demo-1',
    title: '税理士さんに12月分の領収書を送る',
    completed: false,
    assignee: 'shared',
    priority: 'high',
    dueDate: '2026-12-20',
    memo: 'スキャン済みのPDFをまとめて共有',
    createdBy: 'kazuhiro',
    createdAt: Date.now() - 3600000 * 5,
    updatedAt: Date.now() - 3600000 * 5,
  },
  {
    id: 'todo-demo-2',
    title: 'コピー用紙とインクを買う',
    completed: false,
    assignee: 'yu',
    priority: 'normal',
    createdBy: 'yu',
    createdAt: Date.now() - 3600000 * 12,
    updatedAt: Date.now() - 3600000 * 12,
  },
  {
    id: 'todo-demo-3',
    title: 'Firebaseプロジェクトを作成する',
    completed: true,
    assignee: 'kazuhiro',
    priority: 'normal',
    createdBy: 'kazuhiro',
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 3600000 * 2,
    completedAt: Date.now() - 3600000 * 2,
  },
];
