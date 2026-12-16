import { doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';

const PROFILES_COLLECTION = 'userProfiles';

/**
 * ユーザーのお気に入り P・SPO 店舗ID一覧を Firestore（userProfiles/{uid}）とリアルタイム同期
 */
export function subscribePspoFavorites(
  uid: string,
  onUpdate: (favorites: string[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db || !uid) {
    return null;
  }
  return onSnapshot(
    doc(db, PROFILES_COLLECTION, uid),
    (snap) => {
      const raw = snap.exists() ? snap.data()?.pspoFavorites : undefined;
      if (Array.isArray(raw)) {
        onUpdate(raw.filter((item): item is string => typeof item === 'string'));
      } else {
        onUpdate([]);
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * お気に入り P・SPO 店舗ID一覧を Firestore に保存
 */
export async function savePspoFavorites(
  uid: string,
  favorites: string[]
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid) return;
  await setDoc(
    doc(db, PROFILES_COLLECTION, uid),
    {
      pspoFavorites: favorites,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}
