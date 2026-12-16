import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { SEED_INVOICE_ITEM_PRESETS, SEED_INVOICE_PARTIES } from './invoiceSeedData';
import type { InvoiceItemPreset, InvoiceParty } from '../types/invoice';

const PARTIES_COLLECTION = 'invoiceParties';
const ITEM_PRESETS_COLLECTION = 'invoiceItemPresets';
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
