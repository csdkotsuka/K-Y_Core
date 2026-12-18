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
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, isFirebaseConfigured, storage } from './firebase';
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read snapshot'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Live会話中のスナップショット画像を保存し、URL（またはフォールバック用軽量DataURL）を返す
 */
export async function saveLiveSnapshotImage(
  sessionId: string,
  index: number,
  blob: Blob
): Promise<string> {
  if (isFirebaseConfigured && storage) {
    try {
      const path = `geminiLiveSnapshots/${sessionId}_${index}.jpg`;
      const storageRef = ref(storage, path);
      await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
      return await getDownloadURL(storageRef);
    } catch {
      // Storage ルール未更新等の場合は DataURL にフォールバック
    }
  }
  return blobToDataUrl(blob);
}
