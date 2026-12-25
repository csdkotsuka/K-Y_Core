import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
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
  DailyNutritionTotals,
  MealLogRecord,
  MealPerson,
} from '../types/meal';

const COLLECTION_NAME = 'mealLogs';

export function subscribeMealLogs(
  onUpdate: (items: MealLogRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as MealLogRecord),
        id: d.id,
      }));
      items.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      });
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveMealLog(record: MealLogRecord): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload = Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined)
  );
  await setDoc(doc(db, COLLECTION_NAME, record.id), payload);
}

export async function updateMealLog(
  id: string,
  patch: Partial<MealLogRecord>
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload = Object.fromEntries(
    Object.entries({ ...patch, updatedAt: Date.now() }).filter(
      ([, value]) => value !== undefined
    )
  );
  await updateDoc(doc(db, COLLECTION_NAME, id), payload);
}

export async function deleteMealLog(record: MealLogRecord): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await deleteDoc(doc(db, COLLECTION_NAME, record.id));
  if (record.photoPath && storage) {
    await deleteObject(ref(storage, record.photoPath)).catch(() => undefined);
  }
}

export async function uploadMealPhoto(
  file: Blob,
  mealId: string
): Promise<{ url: string; path: string } | null> {
  if (!isFirebaseConfigured || !storage) return null;
  let uploadBlob: Blob = file;
  let contentType = file.type || 'image/jpeg';
  if (file instanceof File && file.type.startsWith('image/')) {
    try {
      uploadBlob = await compressImageToJpeg(file, 1280, 0.8);
      contentType = 'image/jpeg';
    } catch {
      uploadBlob = file;
    }
  }
  const path = `meals/${mealId}_${Date.now()}.jpg`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, uploadBlob, { contentType });
  const url = await getDownloadURL(storageRef);
  return { url, path };
}

export function getTodayJstYmd(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function shiftYmd(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function aggregateDailyNutrition(
  logs: MealLogRecord[],
  date: string,
  person: MealPerson
): DailyNutritionTotals {
  const filtered = logs.filter((l) => l.date === date && l.person === person);
  const totals = filtered.reduce(
    (acc, item) => ({
      calories: acc.calories + (Number(item.calories) || 0),
      protein: acc.protein + (Number(item.protein) || 0),
      fat: acc.fat + (Number(item.fat) || 0),
      carbs: acc.carbs + (Number(item.carbs) || 0),
      fiber: acc.fiber + (Number(item.fiber) || 0),
      salt: acc.salt + (Number(item.salt) || 0),
      count: acc.count + 1,
    }),
    { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, salt: 0, count: 0 }
  );
  return {
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein * 10) / 10,
    fat: Math.round(totals.fat * 10) / 10,
    carbs: Math.round(totals.carbs * 10) / 10,
    fiber: Math.round(totals.fiber * 10) / 10,
    salt: Math.round(totals.salt * 10) / 10,
    count: totals.count,
  };
}
