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
import { db, isFirebaseConfigured, storage } from './firebase';
import type { PhotoItem } from '../types/album';

const PHOTOS_COLLECTION = 'photos';

export async function compressImageToJpeg(
  file: File,
  maxSide = 1600,
  quality = 0.82
): Promise<Blob> {
  const bitmap =
    typeof createImageBitmap === 'function'
      ? await createImageBitmap(file)
      : await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          const url = URL.createObjectURL(file);
          img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
          };
          img.onerror = (err) => {
            URL.revokeObjectURL(url);
            reject(err);
          };
          img.src = url;
        });

  const srcW = bitmap.width;
  const srcH = bitmap.height;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('画像の圧縮処理に失敗しました。');
  }
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  if ('close' in bitmap && typeof bitmap.close === 'function') {
    bitmap.close();
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('JPEG 変換に失敗しました。'));
      },
      'image/jpeg',
      quality
    );
  });
}

export function subscribePhotos(
  onUpdate: (items: PhotoItem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const q = query(collection(db, PHOTOS_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as PhotoItem),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export interface UploadAlbumPhotosInput {
  files: File[];
  takenDate: string;
  caption?: string;
  eventUid?: string;
  eventTitle?: string;
  eventDate?: string;
  expiresAt?: number;
  uploadedBy: string;
}

export async function uploadAlbumPhotos(
  input: UploadAlbumPhotosInput
): Promise<PhotoItem[]> {
  if (!isFirebaseConfigured || !db || !storage) {
    throw new Error('Firebase が設定されていません。');
  }

  const createdItems: PhotoItem[] = [];
  const baseTime = Date.now();

  for (let i = 0; i < input.files.length; i++) {
    const file = input.files[i];
    const id = `photo_${baseTime}_${i}_${crypto.randomUUID().slice(0, 8)}`;
    const storagePath = `album/${id}.jpg`;

    const compressed = await compressImageToJpeg(file);
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, compressed, { contentType: 'image/jpeg' });
    const url = await getDownloadURL(storageRef);

    const item: PhotoItem = {
      id,
      url,
      storagePath,
      takenDate: input.takenDate,
      uploadedBy: input.uploadedBy,
      createdAt: baseTime + i,
      ...(input.caption?.trim() ? { caption: input.caption.trim() } : {}),
      ...(input.eventUid ? { eventUid: input.eventUid } : {}),
      ...(input.eventTitle ? { eventTitle: input.eventTitle } : {}),
      ...(input.eventDate ? { eventDate: input.eventDate } : {}),
      ...(input.expiresAt ? { expiresAt: input.expiresAt } : {}),
    };

    await setDoc(doc(db, PHOTOS_COLLECTION, id), item);
    createdItems.push(item);
  }

  return createdItems;
}

export async function updatePhoto(
  id: string,
  patch: Partial<PhotoItem>
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload: Record<string, FieldValue | string | number> = {};
  for (const [key, value] of Object.entries(patch)) {
    payload[key] =
      value === undefined ? deleteField() : (value as string | number);
  }
  await updateDoc(doc(db, PHOTOS_COLLECTION, id), payload);
}

export async function deletePhoto(item: PhotoItem): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  if (storage && item.storagePath) {
    try {
      await deleteObject(ref(storage, item.storagePath));
    } catch {
      // Storage 上に既に無い場合は無視して Firestore 側を削除する
    }
  }
  await deleteDoc(doc(db, PHOTOS_COLLECTION, item.id));
}
