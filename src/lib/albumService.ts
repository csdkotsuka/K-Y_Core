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

function readUint16(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint16(offset, littleEndian);
}

function readUint32(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint32(offset, littleEndian);
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  const end = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readIfdString(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean
): string | null {
  const type = readUint16(view, entryOffset + 2, littleEndian);
  const count = readUint32(view, entryOffset + 4, littleEndian);
  if (type !== 2 || count === 0) return null;
  if (count <= 4) {
    return readAscii(view, entryOffset + 8, count).trim();
  }
  const valueOffset = tiffStart + readUint32(view, entryOffset + 8, littleEndian);
  if (valueOffset < tiffStart || valueOffset >= view.byteLength) return null;
  return readAscii(view, valueOffset, count).trim();
}

function parseExifDateString(
  raw: string,
  subSecRaw?: string | null,
  offsetRaw?: string | null
): number | null {
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  const subMs = subSecRaw
    ? Number(subSecRaw.replace(/\D/g, '').slice(0, 3).padEnd(3, '0'))
    : 0;
  if (offsetRaw && /^[+-]\d{2}:\d{2}$/.test(offsetRaw)) {
    const msStr = String(Number.isFinite(subMs) ? subMs : 0).padStart(3, '0');
    const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}.${msStr}${offsetRaw}`;
    const ts = Date.parse(iso);
    return Number.isFinite(ts) && ts > 0 ? ts : null;
  }
  const dt = new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    Number(s),
    Number.isFinite(subMs) ? subMs : 0
  );
  const ts = dt.getTime();
  return Number.isFinite(ts) && ts > 0 ? ts : null;
}

function parseJpegExifTimestamp(buffer: ArrayBuffer): number | null {
  const view = new DataView(buffer);
  if (view.byteLength < 12) return null;
  // JPEG SOI (0xFFD8)
  if (view.getUint16(0, false) !== 0xffd8) return null;

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffda || marker === 0xffd9) break;
    if ((marker & 0xff00) !== 0xff00) break;

    const segLen = view.getUint16(offset, false);
    if (segLen < 2 || offset + segLen > view.byteLength) break;

    if (marker === 0xffe1 && segLen >= 10) {
      // Check "Exif\0\0"
      if (
        view.getUint32(offset + 2, false) === 0x45786966 &&
        view.getUint16(offset + 6, false) === 0x0000
      ) {
        const tiffStart = offset + 8;
        if (tiffStart + 8 > view.byteLength) return null;
        const endianMark = view.getUint16(tiffStart, false);
        const littleEndian = endianMark === 0x4949;
        if (!littleEndian && endianMark !== 0x4d4d) return null;

        const firstIfdOffset = readUint32(view, tiffStart + 4, littleEndian);
        const ifd0Offset = tiffStart + firstIfdOffset;
        if (ifd0Offset + 2 > view.byteLength) return null;

        const ifd0Count = readUint16(view, ifd0Offset, littleEndian);
        let exifIfdOffset: number | null = null;
        let dateTimeFallback: string | null = null;

        for (let i = 0; i < ifd0Count; i++) {
          const entryOffset = ifd0Offset + 2 + i * 12;
          if (entryOffset + 12 > view.byteLength) break;
          const tag = readUint16(view, entryOffset, littleEndian);
          if (tag === 0x8769) {
            exifIfdOffset = tiffStart + readUint32(view, entryOffset + 8, littleEndian);
          } else if (tag === 0x0132) {
            dateTimeFallback = readIfdString(view, tiffStart, entryOffset, littleEndian);
          }
        }

        let dateTimeOriginal: string | null = null;
        let dateTimeDigitized: string | null = null;
        let subSecOriginal: string | null = null;
        let offsetTimeOriginal: string | null = null;

        if (exifIfdOffset && exifIfdOffset + 2 <= view.byteLength) {
          const exifCount = readUint16(view, exifIfdOffset, littleEndian);
          for (let i = 0; i < exifCount; i++) {
            const entryOffset = exifIfdOffset + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = readUint16(view, entryOffset, littleEndian);
            if (tag === 0x9003) {
              dateTimeOriginal = readIfdString(view, tiffStart, entryOffset, littleEndian);
            } else if (tag === 0x9004) {
              dateTimeDigitized = readIfdString(view, tiffStart, entryOffset, littleEndian);
            } else if (tag === 0x9291) {
              subSecOriginal = readIfdString(view, tiffStart, entryOffset, littleEndian);
            } else if (tag === 0x9011) {
              offsetTimeOriginal = readIfdString(view, tiffStart, entryOffset, littleEndian);
            }
          }
        }

        const primary = dateTimeOriginal || dateTimeDigitized || dateTimeFallback;
        if (primary) {
          const parsed = parseExifDateString(primary, subSecOriginal, offsetTimeOriginal);
          if (parsed !== null) return parsed;
        }
        return null;
      }
    }
    offset += segLen;
  }
  return null;
}

export async function extractPhotoTakenAt(file: File): Promise<number> {
  try {
    const headerBuf = await file.slice(0, 131072).arrayBuffer();
    const exifTs = parseJpegExifTimestamp(headerBuf);
    if (exifTs !== null) return exifTs;
  } catch {
    // EXIF 読み取り失敗時は lastModified へフォールバック
  }
  if (typeof file.lastModified === 'number' && file.lastModified > 0) {
    return file.lastModified;
  }
  return Date.now();
}

export function getPhotoCalendarDate(item: PhotoItem): string {
  return item.eventDate || item.takenDate || '';
}

export function compareAlbumPhotos(a: PhotoItem, b: PhotoItem): number {
  const dateA = getPhotoCalendarDate(a);
  const dateB = getPhotoCalendarDate(b);
  if (dateA !== dateB) {
    return dateB.localeCompare(dateA);
  }
  const shotA = a.takenAt ?? a.createdAt ?? 0;
  const shotB = b.takenAt ?? b.createdAt ?? 0;
  if (shotA !== shotB) {
    return shotA - shotB;
  }
  const createdDiff = (a.createdAt ?? 0) - (b.createdAt ?? 0);
  if (createdDiff !== 0) return createdDiff;
  return a.id.localeCompare(b.id);
}

export function sortAlbumPhotos(items: PhotoItem[]): PhotoItem[] {
  return [...items].sort(compareAlbumPhotos);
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
      const items = sortAlbumPhotos(
        snap.docs.map((d) => ({
          ...(d.data() as PhotoItem),
          id: d.id,
        }))
      );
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
    const takenAt = await extractPhotoTakenAt(file);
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
      takenAt,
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
