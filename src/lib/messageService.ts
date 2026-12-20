import {
  FieldPath,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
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
  ChatMessage,
  MessageAttachment,
  MessageLocation,
  MessageNotificationSettings,
} from '../types/message';

const MESSAGES_COLLECTION = 'messages';
const NOTIFICATION_SETTINGS_COLLECTION = 'notificationSettings';

export const DEFAULT_NOTIFICATION_SETTINGS: MessageNotificationSettings = {
  enabled: true,
  startTime: '08:00',
  endTime: '22:00',
  updatedAt: 0,
};

export function subscribeMessages(
  onUpdate: (items: ChatMessage[]) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const q = query(collection(db, MESSAGES_COLLECTION), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as ChatMessage),
        id: d.id,
      }));
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function sendMessage(params: {
  text: string;
  file?: File | null;
  gifUrl?: string;
  location?: MessageLocation;
  expiresAt?: number;
  senderUid: string;
  senderEmail: string;
  senderName: string;
}): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase が設定されていません。');
  }
  const trimmed = params.text.trim();
  const trimmedGifUrl = params.gifUrl?.trim();
  if (!trimmed && !params.file && !trimmedGifUrl && !params.location) return;

  const now = Date.now();
  const id = `msg_${now}_${crypto.randomUUID().slice(0, 8)}`;
  let attachment: MessageAttachment | undefined;

  if (params.file) {
    if (!storage) {
      throw new Error('Firebase Storage が設定されていません。');
    }
    const isImage =
      params.file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(params.file.name);
    const isGif =
      params.file.type === 'image/gif' || /\.gif$/i.test(params.file.name);
    let uploadBlob: Blob = params.file;
    let contentType = params.file.type || 'application/octet-stream';
    const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'file';
    let storagePath = `messages/${id}_${safeName}`;

    if (isImage && !isGif) {
      try {
        uploadBlob = await compressImageToJpeg(params.file);
        contentType = 'image/jpeg';
        storagePath = `messages/${id}.jpg`;
      } catch {
        // HEIC等で変換に失敗した場合は元ファイルをそのまま送信する
        uploadBlob = params.file;
        contentType = params.file.type || 'application/octet-stream';
      }
    } else if (isGif) {
      contentType = 'image/gif';
      storagePath = `messages/${id}.gif`;
    }

    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, uploadBlob, { contentType });
    const url = await getDownloadURL(storageRef);

    attachment = {
      url,
      storagePath,
      name: params.file.name,
      mimeType: contentType,
      size: uploadBlob.size,
      isImage,
    };
  }

  const msg: ChatMessage = {
    id,
    text: trimmed,
    senderUid: params.senderUid,
    senderEmail: params.senderEmail,
    senderName: params.senderName,
    readBy: [params.senderUid],
    createdAt: now,
    ...(attachment ? { attachment } : {}),
    ...(trimmedGifUrl ? { gifUrl: trimmedGifUrl } : {}),
    ...(params.location ? { location: params.location } : {}),
    ...(params.expiresAt ? { expiresAt: params.expiresAt } : {}),
  };

  await setDoc(doc(db, MESSAGES_COLLECTION, id), msg);
}

export async function markMessagesAsRead(
  messageIds: string[],
  readerUid: string
): Promise<void> {
  if (!isFirebaseConfigured || !db || !readerUid || messageIds.length === 0) {
    return;
  }
  const firestore = db;
  await Promise.allSettled(
    messageIds.map((id) =>
      updateDoc(doc(firestore, MESSAGES_COLLECTION, id), {
        readBy: arrayUnion(readerUid),
      })
    )
  );
}

export async function toggleMessageReaction(
  messageId: string,
  emoji: string,
  uid: string,
  shouldAdd: boolean
): Promise<void> {
  if (!isFirebaseConfigured || !db || !messageId || !emoji || !uid) return;
  await updateDoc(
    doc(db, MESSAGES_COLLECTION, messageId),
    new FieldPath('reactions', emoji),
    shouldAdd ? arrayUnion(uid) : arrayRemove(uid)
  );
}

export async function deleteMessage(msg: ChatMessage): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  if (storage && msg.attachment?.storagePath) {
    try {
      await deleteObject(ref(storage, msg.attachment.storagePath));
    } catch {
      // ignore missing storage object
    }
  }
  await deleteDoc(doc(db, MESSAGES_COLLECTION, msg.id));
}

export async function fetchNotificationSettings(
  uid: string
): Promise<MessageNotificationSettings> {
  if (!isFirebaseConfigured || !db) return DEFAULT_NOTIFICATION_SETTINGS;
  const snap = await getDoc(doc(db, NOTIFICATION_SETTINGS_COLLECTION, uid));
  if (!snap.exists()) return DEFAULT_NOTIFICATION_SETTINGS;
  return snap.data() as MessageNotificationSettings;
}

export async function saveNotificationSettings(
  uid: string,
  settings: MessageNotificationSettings
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, NOTIFICATION_SETTINGS_COLLECTION, uid), {
    ...settings,
    updatedAt: Date.now(),
  });
}

export function isWithinNotificationWindow(
  settings: MessageNotificationSettings,
  now = new Date()
): boolean {
  if (!settings.enabled) return false;
  const [sh, sm] = settings.startTime.split(':').map(Number);
  const [eh, em] = settings.endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return true;

  const cur = now.getHours() * 60 + now.getMinutes();
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start <= end) {
    return cur >= start && cur <= end;
  }
  // 日またぎ（例: 22:00〜07:00）
  return cur >= start || cur <= end;
}
