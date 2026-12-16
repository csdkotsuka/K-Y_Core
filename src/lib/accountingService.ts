import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { compressImageToJpeg } from './albumService';
import { db, isFirebaseConfigured, storage } from './firebase';
import { DEFAULT_SETTINGS, OWNER_LABELS, SOURCE_LABELS } from './defaults';
import type { AccountingSettings, TransactionRecord } from '../types/accounting';

const TRANSACTIONS_COLLECTION = 'transactions';
const SETTINGS_DOC_PATH = 'settings/accounting';

export async function fetchTransactions(): Promise<TransactionRecord[]> {
  if (!isFirebaseConfigured || !db) {
    return [];
  }
  const q = query(
    collection(db, TRANSACTIONS_COLLECTION),
    orderBy('date', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ ...(d.data() as TransactionRecord), id: d.id }))
    .filter((r) => r.status !== 'void')
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.createdAt ?? 0) - (a.createdAt ?? 0);
    });
}

export async function saveTransaction(record: TransactionRecord): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload = Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined)
  );
  await setDoc(doc(db, TRANSACTIONS_COLLECTION, record.id), payload);
}

export async function updateTransaction(
  id: string,
  patch: Partial<TransactionRecord>
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload = Object.fromEntries(
    Object.entries({ ...patch, updatedAt: Date.now() }).filter(
      ([, value]) => value !== undefined
    )
  );
  await updateDoc(doc(db, TRANSACTIONS_COLLECTION, id), payload);
}

export async function uploadReceiptImage(
  file: Blob,
  transactionId: string
): Promise<{ url: string; path: string } | null> {
  if (!isFirebaseConfigured || !storage) return null;
  let uploadBlob: Blob = file;
  let contentType = file.type || 'image/jpeg';
  if (file instanceof File && file.type.startsWith('image/')) {
    try {
      uploadBlob = await compressImageToJpeg(file);
      contentType = 'image/jpeg';
    } catch {
      uploadBlob = file;
    }
  }
  const path = `receipts/${transactionId}_${Date.now()}.jpg`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, uploadBlob, { contentType });
  const url = await getDownloadURL(storageRef);
  return { url, path };
}

export async function fetchSettings(): Promise<AccountingSettings> {
  if (!isFirebaseConfigured || !db) return DEFAULT_SETTINGS;
  const snap = await getDoc(doc(db, SETTINGS_DOC_PATH));
  if (!snap.exists()) {
    await setDoc(doc(db, SETTINGS_DOC_PATH), DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  }
  return snap.data() as AccountingSettings;
}

export async function saveSettings(settings: AccountingSettings): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, SETTINGS_DOC_PATH), settings);
}

export function exportTransactionsToCsv(
  records: TransactionRecord[],
  settings: AccountingSettings,
  filename: string
): void {
  const categoryMap = new Map(settings.categories.map((c) => [c.id, c]));
  const header = [
    '日付',
    '区分',
    '内容・取引先',
    '金額(税込)',
    '税率(%)',
    '適格請求書',
    'カテゴリ',
    '勘定科目',
    '帰属',
    '資金元',
    'ステータス',
    'メモ',
  ];

  const rows = records
    .filter((r) => r.status !== 'void')
    .map((r) => {
      const cat = categoryMap.get(r.categoryId);
      const account =
        settings.mode === 'corporate'
          ? cat?.corporateAccount ?? ''
          : cat?.personalAccount ?? '';
      return [
        r.date,
        r.type === 'income' ? '収入' : '支出',
        r.title,
        String(r.amount),
        String(r.taxRate),
        r.isQualifiedInvoice ? '対象' : '対象外',
        cat?.name ?? '',
        account,
        OWNER_LABELS[r.owner],
        SOURCE_LABELS[r.paymentSource],
        r.status === 'confirmed' ? '確定' : '確認待ち',
        r.memo ?? '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });

  const bom = '\uFEFF';
  const csv = bom + [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
