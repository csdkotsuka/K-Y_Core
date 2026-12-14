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
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { compressImageToJpeg } from './albumService';
import { db, isFirebaseConfigured, storage } from './firebase';
import type {
  SharedAttachment,
  SharedGroup,
  SharedSpaceItem,
} from '../types/sharedSpace';

const SHARED_GROUPS_COLLECTION = 'sharedGroups';
const SHARED_ITEMS_COLLECTION = 'sharedItems';

export function subscribeSharedGroups(
  onUpdate: (groups: SharedGroup[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const q = query(collection(db, SHARED_GROUPS_COLLECTION), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      const groups = snap.docs.map((d) => ({
        ...(d.data() as SharedGroup),
        id: d.id,
      }));
      onUpdate(groups);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveSharedGroup(group: SharedGroup): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, SHARED_GROUPS_COLLECTION, group.id), group);
}

export async function deleteSharedGroup(id: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await deleteDoc(doc(db, SHARED_GROUPS_COLLECTION, id));
}

export function subscribeSharedItems(
  onUpdate: (items: SharedSpaceItem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const q = query(collection(db, SHARED_ITEMS_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as SharedSpaceItem),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function uploadSharedAttachment(
  itemId: string,
  file: File
): Promise<SharedAttachment> {
  if (!isFirebaseConfigured || !storage) {
    throw new Error('Firebase Storage が設定されていません。');
  }
  const isImage = file.type.startsWith('image/');
  const isGif = file.type === 'image/gif';
  let uploadBlob: Blob = file;
  let contentType = file.type || 'application/octet-stream';
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'file';
  let storagePath = `shared/${itemId}_${safeName}`;

  if (isImage && !isGif) {
    uploadBlob = await compressImageToJpeg(file);
    contentType = 'image/jpeg';
    storagePath = `shared/${itemId}.jpg`;
  } else if (isGif) {
    contentType = 'image/gif';
    storagePath = `shared/${itemId}.gif`;
  }

  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, uploadBlob, { contentType });
  const url = await getDownloadURL(storageRef);

  return {
    url,
    storagePath,
    name: file.name,
    mimeType: contentType,
    size: uploadBlob.size,
    isImage,
  };
}

export async function deleteSharedAttachmentFile(storagePath: string): Promise<void> {
  if (!storage || !storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // ignore missing storage object
  }
}

export async function saveSharedItem(item: SharedSpaceItem): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload = Object.fromEntries(
    Object.entries(item).filter(([, value]) => value !== undefined)
  );
  await setDoc(doc(db, SHARED_ITEMS_COLLECTION, item.id), payload);
}

export async function updateSharedItem(
  id: string,
  patch: Partial<SharedSpaceItem>
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload: Record<string, FieldValue | Partial<unknown> | undefined> = {
    updatedAt: Date.now(),
  };
  for (const [key, value] of Object.entries(patch)) {
    payload[key] =
      value === undefined
        ? deleteField()
        : (value as Partial<unknown>);
  }
  await updateDoc(doc(db, SHARED_ITEMS_COLLECTION, id), payload);
}

export async function deleteSharedItem(item: SharedSpaceItem): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  if (item.attachment?.storagePath) {
    await deleteSharedAttachmentFile(item.attachment.storagePath);
  }
  await deleteDoc(doc(db, SHARED_ITEMS_COLLECTION, item.id));
}
