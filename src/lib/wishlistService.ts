import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type FieldValue,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import type { WishlistItem } from '../types/wishlist';

const WISHLIST_COLLECTION = 'wishlist';

export function subscribeWishlist(
  onUpdate: (items: WishlistItem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const q = query(collection(db, WISHLIST_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as WishlistItem),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveWishlistItem(item: WishlistItem): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload = Object.fromEntries(
    Object.entries(item).filter(([, value]) => value !== undefined)
  );
  await setDoc(doc(db, WISHLIST_COLLECTION, item.id), payload);
}

export async function updateWishlistItem(
  id: string,
  patch: Partial<WishlistItem>
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload: Record<string, FieldValue | string | number | boolean> = {
    updatedAt: Date.now(),
  };
  for (const [key, value] of Object.entries(patch)) {
    payload[key] =
      value === undefined
        ? deleteField()
        : (value as string | number | boolean);
  }
  await updateDoc(doc(db, WISHLIST_COLLECTION, id), payload);
}

export async function deleteWishlistItem(id: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await deleteDoc(doc(db, WISHLIST_COLLECTION, id));
}
