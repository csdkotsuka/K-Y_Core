import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { db, isFirebaseConfigured, storage } from './firebase';
import { SEED_INVOICE_ITEM_PRESETS, SEED_INVOICE_PARTIES } from './invoiceSeedData';
import type {
  InvoiceItemPreset,
  InvoiceParty,
  InvoicePdfRecord,
} from '../types/invoice';

const PARTIES_COLLECTION = 'invoiceParties';
const ITEM_PRESETS_COLLECTION = 'invoiceItemPresets';
const HISTORY_COLLECTION = 'invoiceHistory';
const SEED_MARKER_DOC = 'invoiceSeed_v4';

function stripUndefined(obj: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== '') {
      out[k] = v;
    }
  }
  return out;
}

export function subscribeInvoiceParties(
  onUpdate: (items: InvoiceParty[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) return null;
  const q = query(collection(db, PARTIES_COLLECTION), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as InvoiceParty),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveInvoiceParty(party: InvoiceParty): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, PARTIES_COLLECTION, party.id), stripUndefined(party));
}

export async function deleteInvoiceParty(id: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await deleteDoc(doc(db, PARTIES_COLLECTION, id));
}

export function subscribeInvoiceItemPresets(
  onUpdate: (items: InvoiceItemPreset[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) return null;
  const q = query(
    collection(db, ITEM_PRESETS_COLLECTION),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as InvoiceItemPreset),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveInvoiceItemPreset(
  preset: InvoiceItemPreset
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(db, ITEM_PRESETS_COLLECTION, preset.id),
    stripUndefined(preset)
  );
}

export async function deleteInvoiceItemPreset(id: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await deleteDoc(doc(db, ITEM_PRESETS_COLLECTION, id));
}

export async function seedInvoicePartiesIfNeeded(): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const firestore = db;
  try {
    const markerRef = doc(firestore, 'settings', SEED_MARKER_DOC);
    const markerSnap = await getDoc(markerRef);
    if (markerSnap.exists()) return;

    const obsoleteItemIds = [
      'seed_item_02', 'seed_item_03', 'seed_item_04', 'seed_item_05',
      'seed_item_06', 'seed_item_07', 'seed_item_08', 'seed_item_09',
      'seed_item_10', 'seed_item_11', 'seed_item_12', 'seed_item_13',
      'seed_item_14', 'seed_item_15', 'seed_item_16', 'seed_item_17',
      'seed_item_18', 'seed_item_19', 'seed_item_21', 'seed_item_22',
      'seed_item_23', 'seed_item_24', 'seed_item_25', 'seed_item_26',
      'seed_item_27', 'seed_item_28',
    ];

    await Promise.all([
      ...SEED_INVOICE_PARTIES.map(async (party) => {
        const ref = doc(firestore, PARTIES_COLLECTION, party.id);
        const existing = await getDoc(ref);
        if (!existing.exists()) {
          await setDoc(ref, stripUndefined(party));
        }
      }),
      ...SEED_INVOICE_ITEM_PRESETS.map((preset) =>
        setDoc(doc(firestore, ITEM_PRESETS_COLLECTION, preset.id), stripUndefined(preset))
      ),
      ...obsoleteItemIds.map((id) =>
        deleteDoc(doc(firestore, ITEM_PRESETS_COLLECTION, id)).catch(() => undefined)
      ),
    ]);
    await setDoc(markerRef, { seededAt: Date.now() });
  } catch {
    // 権限不足等の場合は次回再試行できるよう無視
  }
}

export function subscribeInvoiceHistory(
  onUpdate: (items: InvoicePdfRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) return null;
  const q = query(collection(db, HISTORY_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as InvoicePdfRecord),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveInvoicePdfRecord(params: {
  id: string;
  issueDate: string;
  subject: string;
  recipientName: string;
  senderName: string;
  total: number;
  filename: string;
  blob: Blob;
  createdBy: string;
}): Promise<InvoicePdfRecord> {
  const now = Date.now();
  if (!isFirebaseConfigured || !db || !storage) {
    const previewUrl = URL.createObjectURL(params.blob);
    return {
      id: params.id,
      issueDate: params.issueDate,
      subject: params.subject,
      recipientName: params.recipientName,
      senderName: params.senderName,
      total: params.total,
      filename: params.filename,
      pdfUrl: previewUrl,
      storagePath: '',
      createdAt: now,
      createdBy: params.createdBy,
    };
  }

  // storage.rules で application/pdf が許可されている receipts/ パスへ保存
  const storagePath = `receipts/invoice_${params.id}.pdf`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, params.blob, {
    contentType: 'application/pdf',
  });
  const pdfUrl = await getDownloadURL(storageRef);

  const record: InvoicePdfRecord = {
    id: params.id,
    issueDate: params.issueDate,
    subject: params.subject,
    recipientName: params.recipientName,
    senderName: params.senderName,
    total: params.total,
    filename: params.filename,
    pdfUrl,
    storagePath,
    createdAt: now,
    createdBy: params.createdBy,
  };

  await setDoc(doc(db, HISTORY_COLLECTION, params.id), stripUndefined(record));
  return record;
}

export async function updateInvoicePdfFilename(
  id: string,
  filename: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, HISTORY_COLLECTION, id), { filename }, { merge: true });
}

export async function setInvoicePdfHidden(
  id: string,
  hidden: boolean
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(db, HISTORY_COLLECTION, id),
    { hiddenAt: hidden ? Date.now() : deleteField() },
    { merge: true }
  );
}

export async function deleteInvoicePdfRecord(
  record: InvoicePdfRecord
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  if (storage && record.storagePath) {
    try {
      await deleteObject(ref(storage, record.storagePath));
    } catch {
      // Storage 側が既に存在しない場合は無視
    }
  }
  await deleteDoc(doc(db, HISTORY_COLLECTION, record.id));
}
