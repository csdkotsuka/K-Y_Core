import type { User } from 'firebase/auth';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { arrayUnion, doc, setDoc } from 'firebase/firestore';
import { app, db, isFirebaseConfigured } from './firebase';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;

export function isVapidConfigured(): boolean {
  return Boolean(VAPID_KEY && VAPID_KEY.trim());
}

export async function registerPushToken(
  uid: string,
  requestPermission: boolean
): Promise<{ ok: boolean; reason?: string }> {
  if (!isFirebaseConfigured || !app || !db) {
    return { ok: false, reason: 'Firebase が未設定です。' };
  }
  if (!VAPID_KEY || !VAPID_KEY.trim()) {
    return { ok: false, reason: 'VITE_FIREBASE_VAPID_KEY が未設定です。' };
  }
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { ok: false, reason: 'このブラウザはプッシュ通知に未対応です。' };
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    return { ok: false, reason: 'この環境では FCM が利用できません（iPhone はホーム画面に追加した PWA から開いてください）。' };
  }

  let permission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { ok: false, reason: '通知が許可されていません。' };
  }

  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  await navigator.serviceWorker.ready;

  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY.trim(),
    serviceWorkerRegistration: registration,
  });

  if (!token) {
    return { ok: false, reason: 'プッシュ通知トークンの取得に失敗しました。' };
  }

  await setDoc(
    doc(db, 'notificationSettings', uid),
    {
      fcmTokens: arrayUnion(token),
      updatedAt: Date.now(),
    },
    { merge: true }
  );

  return { ok: true };
}

export async function triggerPushNotify(
  user: User,
  senderName: string,
  text: string,
  url = '/messages'
): Promise<void> {
  try {
    const idToken = await user.getIdToken();
    await fetch('/api/messages/notify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ senderName, text, url }),
    });
  } catch {
    // 通知送信失敗はチャット送信自体のエラーにしない
  }
}
