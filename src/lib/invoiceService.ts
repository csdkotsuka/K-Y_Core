import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import type { InvoiceItemPreset, InvoiceParty } from '../types/invoice';

const PARTIES_COLLECTION = 'invoiceParties';
const ITEM_PRESETS_COLLECTION = 'invoiceItemPresets';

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
