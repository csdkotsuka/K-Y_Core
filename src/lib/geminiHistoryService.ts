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
import type { GeminiLiveHistorySession } from '../types/geminiHistory';

const COLLECTION_NAME = 'geminiLiveHistory';

export function subscribeGeminiLiveHistory(
  onUpdate: (items: GeminiLiveHistorySession[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const q = query(collection(db, COLLECTION_NAME), orderBy('startedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as GeminiLiveHistorySession),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveGeminiLiveHistorySession(
  session: GeminiLiveHistorySession
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    return;
  }
  await setDoc(doc(db, COLLECTION_NAME, session.id), session);
}

export async function deleteGeminiLiveHistorySession(id: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    return;
  }
  await deleteDoc(doc(db, COLLECTION_NAME, id));
}
