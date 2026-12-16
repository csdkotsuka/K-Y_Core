import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, isFirebaseConfigured } from './firebase';
import type { AppModuleId } from '../types/accounting';

export type UserAvatarRole = 'kazuhiro' | 'yu';
export type LastSeenModules = Partial<Record<AppModuleId, number>>;
export type ModuleActivityMap = Partial<
  Record<AppModuleId, { updatedAt: number; actorUid: string }>
>;

const PROFILES_COLLECTION = 'userProfiles';
const MODULE_ACTIVITY_COLLECTION = 'moduleActivity';
const TRACKED_MODULES: AppModuleId[] = [
  'accounting',
  'todo',
  'wishlist',
  'shared_space',
  'calendar',
  'album',
  'messages',
];

export function inferRoleFromUser(user: User | null): UserAvatarRole | null {
  if (!user) return null;
  const text = `${user.email || ''} ${user.displayName || ''}`.toLowerCase();
  if (!text.trim()) return null;
  if (/yu|yuko|naito|裕|ゆう/.test(text)) return 'yu';
  if (/kazuhiro|kotsuka|和宏|かずひろ/.test(text)) return 'kazuhiro';
  return null;
}

export async function fetchUserAvatarRole(user: User): Promise<UserAvatarRole> {
  const inferred = inferRoleFromUser(user);
  if (!isFirebaseConfigured || !db) {
    return inferred || 'kazuhiro';
  }
  try {
    const snap = await getDoc(doc(db, PROFILES_COLLECTION, user.uid));
    const savedRole = snap.exists() ? snap.data()?.role : undefined;

    if (inferred) {
      if (savedRole !== inferred) {
        await setDoc(
          doc(db, PROFILES_COLLECTION, user.uid),
          { role: inferred, updatedAt: Date.now() },
          { merge: true }
        );
      }
      return inferred;
    }

    if (savedRole === 'kazuhiro' || savedRole === 'yu') {
      return savedRole;
    }
    return 'kazuhiro';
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

export async function fetchCompanionEnabled(uid: string): Promise<boolean> {
  if (!isFirebaseConfigured || !db || !uid) return true;
  try {
    const snap = await getDoc(doc(db, PROFILES_COLLECTION, uid));
    const val = snap.exists() ? snap.data()?.companionEnabled : undefined;
    return typeof val === 'boolean' ? val : true;
  } catch {
    return true;
  }
}

export async function saveCompanionEnabled(
  uid: string,
  enabled: boolean
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid) return;
  try {
    await setDoc(
      doc(db, PROFILES_COLLECTION, uid),
      { companionEnabled: enabled, updatedAt: Date.now() },
      { merge: true }
    );
  } catch {
    // ignore background preference sync error
  }
}

export async function fetchLastSeenModules(uid: string): Promise<LastSeenModules> {
  const now = Date.now();
  const fallback: LastSeenModules = {};
  for (const mod of TRACKED_MODULES) {
    fallback[mod] = now;
  }
  if (!isFirebaseConfigured || !db) return fallback;

  try {
    const snap = await getDoc(doc(db, PROFILES_COLLECTION, uid));
    const existing =
      (snap.exists() ? (snap.data()?.lastSeenModules as LastSeenModules | undefined) : undefined) ||
      {};
    const merged: LastSeenModules = { ...existing };
    let needsSave = false;
    for (const mod of TRACKED_MODULES) {
      if (typeof merged[mod] !== 'number') {
        merged[mod] = now;
        needsSave = true;
      }
    }
    if (needsSave) {
      await setDoc(
        doc(db, PROFILES_COLLECTION, uid),
        { lastSeenModules: merged, updatedAt: now },
        { merge: true }
      );
    }
    return merged;
  } catch {
    return fallback;
  }
}

export async function saveLastSeenModule(
  uid: string,
  moduleId: AppModuleId,
  timestamp = Date.now()
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await setDoc(
      doc(db, PROFILES_COLLECTION, uid),
      { lastSeenModules: { [moduleId]: timestamp }, updatedAt: timestamp },
      { merge: true }
    );
  } catch {
    // ignore background seen sync failure
  }
}

export async function recordModuleActivity(
  moduleId: AppModuleId,
  actorUid: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await setDoc(doc(db, MODULE_ACTIVITY_COLLECTION, moduleId), {
      updatedAt: Date.now(),
      actorUid,
    });
  } catch {
    // ignore background activity sync failure
  }
}

export function subscribeModuleActivity(
  onUpdate: (activity: ModuleActivityMap) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) return null;
  return onSnapshot(
    collection(db, MODULE_ACTIVITY_COLLECTION),
    (snap) => {
      const next: ModuleActivityMap = {};
      for (const d of snap.docs) {
        const data = d.data() as { updatedAt?: number; actorUid?: string };
        if (typeof data.updatedAt === 'number' && typeof data.actorUid === 'string') {
          next[d.id as AppModuleId] = {
            updatedAt: data.updatedAt,
            actorUid: data.actorUid,
          };
        }
      }
      onUpdate(next);
    },
    () => {
      // ignore subscription error
    }
  );
}
