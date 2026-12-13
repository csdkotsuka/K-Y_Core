import { doc, getDoc, setDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, isFirebaseConfigured } from './firebase';

export type UserAvatarRole = 'kazuhiro' | 'yu';

const PROFILES_COLLECTION = 'userProfiles';

export function inferRoleFromUser(user: User | null): UserAvatarRole | null {
  if (!user) return null;
  const text = `${user.email || ''} ${user.displayName || ''}`.toLowerCase();
  if (!text.trim()) return null;
  if (/yu|yuko|naito|裕/.test(text)) return 'yu';
  if (/kazuhiro|kotsuka|和宏/.test(text)) return 'kazuhiro';
  return null;
}

export async function fetchUserAvatarRole(user: User): Promise<UserAvatarRole> {
  const inferred = inferRoleFromUser(user);
  if (!isFirebaseConfigured || !db) {
    return inferred || 'kazuhiro';
  }
  try {
    const snap = await getDoc(doc(db, PROFILES_COLLECTION, user.uid));
    if (snap.exists()) {
      const role = snap.data()?.role;
      if (role === 'kazuhiro' || role === 'yu') {
        return role;
      }
    }
    const fallback = inferred || 'kazuhiro';
    if (inferred) {
      await setDoc(
        doc(db, PROFILES_COLLECTION, user.uid),
        { role: fallback, updatedAt: Date.now() },
        { merge: true }
      );
    }
    return fallback;
  } catch {
    return inferred || 'kazuhiro';
  }
}

export async function saveUserAvatarRole(
  uid: string,
  role: UserAvatarRole
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(
    doc(db, PROFILES_COLLECTION, uid),
    { role, updatedAt: Date.now() },
    { merge: true }
  );
}
