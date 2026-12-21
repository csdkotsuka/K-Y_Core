import { importPKCS8, SignJWT } from 'jose';
import {
  parseServiceAccount,
  verifyFirebaseIdToken,
  type PasskeyEnv,
} from './passkey';

interface FirestoreValue {
  booleanValue?: boolean;
  stringValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
}

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreValue>;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function getGoogleAccessToken(sa: {
  client_email: string;
  private_key: string;
}): Promise<string> {
  const privateKey = await importPKCS8(sa.private_key, 'RS256');
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({
    scope:
      'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
  })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(privateKey);

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!res.ok) {
    throw new Error(`OAuth2 トークン取得に失敗しました (${res.status})`);
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error('access_token が取得できませんでした。');
  }
  return data.access_token;
}

function isWithinJstWindow(startTime: string, endTime: string): boolean {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return true;

  const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const cur = jst.getUTCHours() * 60 + jst.getUTCMinutes();
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start <= end) {
    return cur >= start && cur <= end;
  }
  return cur >= start || cur <= end;
}

export async function handleNotifyRequest(
  request: Request,
  env: PasskeyEnv,
  pathname: string
): Promise<Response | null> {
  if (pathname !== '/api/messages/notify' || request.method !== 'POST') {
    return null;
  }

  let sa: ReturnType<typeof parseServiceAccount>;
  let sender: { uid: string; email: string };
  try {
    sa = parseServiceAccount(env);
    sender = await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : '認証が必要です。' },
      401
    );
  }

  try {
    const body = (await request.json()) as {
      senderName?: string;
      text?: string;
      url?: string;
    };

    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    const targetUrl =
      rawUrl.startsWith('/') && !rawUrl.startsWith('//') ? rawUrl : '/messages';

    const accessToken = await getGoogleAccessToken(sa);
    const docsRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents/notificationSettings`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!docsRes.ok) {
      return json({ sent: 0, skipped: 'firestore_read_failed' }, 200);
    }

    const docsJson = (await docsRes.json()) as {
      documents?: FirestoreDocument[];
    };
    const docs = docsJson.documents || [];

    const sanitizeText = (val: unknown, maxLen: number) =>
      typeof val === 'string'
        ? val.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen)
        : '';
    const title = sanitizeText(body.senderName, 50) || '新着メッセージ';
    const messageBody = sanitizeText(body.text, 500) || '新しいメッセージが届きました';

    let sentCount = 0;

    const requestOrigin = new URL(request.url).origin;
    const absoluteLink = `${requestOrigin}${targetUrl}`;

    for (const doc of docs) {
      const uid = doc.name.split('/').pop();
      if (!uid || uid === sender.uid) continue;

      const fields = doc.fields || {};
      const enabled = fields.enabled?.booleanValue ?? true;
      if (!enabled) continue;

      const startTime = fields.startTime?.stringValue || '08:00';
      const endTime = fields.endTime?.stringValue || '22:00';
      if (!isWithinJstWindow(startTime, endTime)) continue;

      const tokens = Array.from(
        new Set(
          (fields.fcmTokens?.arrayValue?.values || [])
            .map((v) => v.stringValue)
            .filter((t): t is string => Boolean(t))
        )
      );

      for (const token of tokens) {
        const fcmRes = await fetch(
          `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              message: {
                token,
                notification: {
                  title,
                  body: messageBody,
                },
                data: {
                  url: targetUrl,
                },
                webpush: {
                  fcm_options: {
                    link: absoluteLink,
                  },
                },
              },
            }),
          }
        );
        if (fcmRes.ok) {
          sentCount += 1;
        }
      }
    }

    return json({ sent: sentCount });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : '通知送信エラー' },
      500
    );
  }
}
