import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type FieldValue,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import type { TodoItem } from '../types/todo';

const TODOS_COLLECTION = 'todos';

/**
 * Firebase Firestore 上の共有ToDoをリアルタイム購読する。
 * Firebase未設定（プレビュー）時は null を返し、呼び出し側でメモリ状態を使う。
 */
export function subscribeTodos(
  onUpdate: (items: TodoItem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const q = query(collection(db, TODOS_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as TodoItem),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * 共有ToDo一覧を1回取得する。
 */
export async function fetchTodos(): Promise<TodoItem[]> {
  if (!isFirebaseConfigured || !db) {
    return [];
  }
  const q = query(collection(db, TODOS_COLLECTION), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as TodoItem), id: d.id }));
}

/**
 * 新規ToDoをFirestoreへ保存する。
 */
export async function saveTodo(item: TodoItem): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload = Object.fromEntries(
    Object.entries(item).filter(([, value]) => value !== undefined)
  );
  await setDoc(doc(db, TODOS_COLLECTION, item.id), payload);
}

/**
 * 既存ToDoを部分更新する。undefinedのフィールドはFirestoreから削除する。
 */
export async function updateTodo(
  id: string,
  patch: Partial<TodoItem>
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
  await updateDoc(doc(db, TODOS_COLLECTION, id), payload);
}

/**
 * ToDoをFirestoreから削除する。
 */
export async function deleteTodo(id: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await deleteDoc(doc(db, TODOS_COLLECTION, id));
}
