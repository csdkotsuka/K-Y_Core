export type OwnerType = 'kazuhiro' | 'yu' | 'shared';
export type PaymentSource = 'shared_pool' | 'kazuhiro' | 'yu';
export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'pending' | 'confirmed' | 'void';

export type AccountingMode = 'personal' | 'corporate';

export interface TaxRateConfig {
  id: string;
  label: string;
  rate: number; // e.g. 10, 8, 0
  isDefault?: boolean;
}

export interface CategoryConfig {
  id: string;
  name: string;
  type: TransactionType;
  personalAccount: string; // 個人事業（確定申告）用科目
  corporateAccount: string; // 合同会社（法人）用科目
  color: string;
}

export interface TaxBreakdownItem {
  rate: number;
  amount: number;
  label: string;
}

export interface TransactionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  title: string;
  amount: number;
  taxRate: number;
  taxBreakdowns?: TaxBreakdownItem[];
  isQualifiedInvoice: boolean;
  categoryId: string;
  owner: OwnerType;
  paymentSource: PaymentSource;
  status: TransactionStatus;
  receiptUrl?: string;
  receiptPath?: string;
  memo?: string;
  aiConfidence?: number;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface AccountingSettings {
  mode: AccountingMode;
  categories: CategoryConfig[];
  taxRates: TaxRateConfig[];
}

export interface ReceiptScanResult {
  date: string;
  title: string;
  amount: number;
  taxRate: number;
  taxBreakdowns?: TaxBreakdownItem[];
  isQualifiedInvoice: boolean;
  type: TransactionType;
  categoryId: string;
  ownerSuggestion: OwnerType;
  confidence: number;
  memo?: string;
}

export type AppModuleId =
  | 'welcome'
  | 'accounting'
  | 'invoice'
  | 'todo'
  | 'wishlist'
  | 'shared_space'
  | 'calendar'
  | 'album'
  | 'messages'
  | 'meals'
  | 'consulting'
  | 'guide'
  | 'pspo'
  | 'gemini_history'
  | 'passkey_hub';

export interface AppModuleMeta {
  id: AppModuleId;
  name: string;
  subtitle: string;
  badge?: string;
}
