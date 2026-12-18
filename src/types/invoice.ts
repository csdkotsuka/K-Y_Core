export type InvoiceHonorific = '様' | '御中' | 'なし';

export interface InvoiceParty {
  id: string;
  name: string;
  honorific?: InvoiceHonorific;
  postalCode?: string;
  address?: string;
  tel?: string;
  email?: string;
  // 振込先（請求元・宛名と1レコードで管理）
  bankName?: string;
  branchName?: string;
  accountType?: '普通' | '当座';
  accountNumber?: string;
  accountHolder?: string;
  createdAt: number;
  updatedAt: number;
}

export interface InvoiceItemPreset {
  id: string;
  name: string;
  unit: number;
  unitPrice: number;
  createdAt: number;
  updatedAt: number;
}

export interface InvoiceLineItem {
  id: string;
  presetId?: string;
  name: string;
  unit: number;
  unitPrice: number;
  amount: number;
}

export interface InvoicePdfRecord {
  id: string;
  issueDate: string;
  subject: string;
  recipientName: string;
  senderName: string;
  total: number;
  filename: string;
  pdfUrl: string;
  storagePath: string;
  createdAt: number;
  createdBy: string;
  hiddenAt?: number;
}
