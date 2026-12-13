import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  type WebAuthnCredential,
} from '@simplewebauthn/server';
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from 'jose';

export interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface PasskeyEnv {
  PASSKEY_KV?: KVNamespaceLike;
  FIREBASE_SERVICE_ACCOUNT_JSON?: string;
  WEBAUTHN_RP_ID?: string;
  WEBAUTHN_ORIGIN?: string;
  WEBAUTHN_CHALLENGE_SECRET?: string;
  ALLOWED_EMAILS?: string;
}

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

interface StoredCredential {
  id: string;
  uid: string;
  email: string;
  publicKey: string; // base64url
  counter: number;
  transports?: WebAuthnCredential['transports'];
  deviceType: string;
  backedUp: boolean;
  label: string;
  createdAt: number;
}

interface StoredChallenge {
  uid?: string;
  type: 'register' | 'auth';
  createdAt: number;
}

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  )
);

const CHALLENGE_COOKIE_NAME = 'ky_passkey_challenge';
const CHALLENGE_TTL_SECONDS = 300;

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function parseServiceAccount(env: PasskeyEnv): {
  project_id: string;
  client_email: string;
  private_key: string;
} {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON が設定されていません。');
  }
  const parsed = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as Partial<ServiceAccount>;
  if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON の形式が不正です。');
  }
  return {
    project_id: parsed.project_id,
    client_email: parsed.client_email,
    private_key: parsed.private_key.replace(/\\n/g, '\n'),
  };
}

function getRpConfig(request: Request, env: PasskeyEnv): { rpID: string; origin: string } {
  const url = new URL(request.url);
  const rawRpId = (env.WEBAUTHN_RP_ID || url.hostname).trim();
  let rpID = rawRpId;
  if (rawRpId.includes('://')) {
    try {
      rpID = new URL(rawRpId).hostname;
    } catch {
      rpID = rawRpId.replace(/^https?:\/\//i, '').split('/')[0].split(':')[0];
    }
  } else {
    rpID = rawRpId.split('/')[0].split(':')[0];
  }

  const rawOrigin = (env.WEBAUTHN_ORIGIN || url.origin).trim().replace(/\/+$/, '');
  const origin = rawOrigin.includes('://') ? rawOrigin : `https://${rawOrigin}`;
  return { rpID, origin };
}

async function signChallengeCookieValue(challenge: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(challenge));
  return `${challenge}.${uint8ArrayToBase64Url(new Uint8Array(sig))}`;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isEmailAllowed(email: string, allowedEmails?: string): boolean {
  if (!allowedEmails || !allowedEmails.trim()) return true;
  const list = allowedEmails
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (list.length === 0) return true;
  return Boolean(email && list.includes(email.trim().toLowerCase()));
}

async function verifyChallengeCookieValue(
  cookieHeader: string | null,
  expectedChallenge: string,
  secret: string
): Promise<boolean> {
  if (!cookieHeader) return false;
  const pairs = cookieHeader.split(';').map((s) => s.trim());
  const target = pairs.find((p) => p.startsWith(`${CHALLENGE_COOKIE_NAME}=`));
  if (!target) return false;
  const value = decodeURIComponent(target.slice(CHALLENGE_COOKIE_NAME.length + 1));
  const [challenge, sig] = value.split('.');
  if (!challenge || !sig || !constantTimeEqual(challenge, expectedChallenge)) return false;
  const expected = await signChallengeCookieValue(challenge, secret);
  return constantTimeEqual(expected, value);
}

function extractClientChallenge(response: { response: { clientDataJSON: string } }): string {
  const decoded = new TextDecoder().decode(base64UrlToUint8Array(response.response.clientDataJSON));
  const clientData = JSON.parse(decoded) as { challenge?: string };
  if (!clientData.challenge) {
    throw new Error('clientDataJSON に challenge が含まれていません。');
  }
  return clientData.challenge;
}

export async function verifyFirebaseIdToken(
  request: Request,
  projectId: string,
  allowedEmails?: string
): Promise<{ uid: string; email: string }> {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('認証トークンがありません。');
  }
  const token = authHeader.slice(7).trim();
  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });
  if (!payload.sub) {
    throw new Error('UID が取得できませんでした。');
  }
  const email = typeof payload.email === 'string' ? payload.email : '';
  if (!isEmailAllowed(email, allowedEmails)) {
    throw new Error('このアカウントはアクセスを許可されていません。');
  }
  return {
    uid: payload.sub,
    email,
  };
}

async function createFirebaseCustomToken(
  sa: ServiceAccount,
  uid: string
): Promise<string> {
  const privateKey = await importPKCS8(sa.private_key, 'RS256');
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ uid })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience(
      'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit'
    )
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(privateKey);
}

async function saveChallenge(
  kv: KVNamespaceLike,
  challenge: string,
  meta: StoredChallenge,
  secret?: string
): Promise<Record<string, string>> {
  await kv.put(`challenge:${challenge}`, JSON.stringify(meta), {
    expirationTtl: CHALLENGE_TTL_SECONDS,
  });
  if (!secret) return {};
  const signed = await signChallengeCookieValue(challenge, secret);
  return {
    'Set-Cookie': `${CHALLENGE_COOKIE_NAME}=${encodeURIComponent(
      signed
    )}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${CHALLENGE_TTL_SECONDS}`,
  };
}

async function consumeChallenge(
  request: Request,
  kv: KVNamespaceLike,
  challenge: string,
  expectedType: 'register' | 'auth',
  expectedUid?: string,
  secret?: string
): Promise<void> {
  const key = `challenge:${challenge}`;
  const raw = await kv.get(key);
  if (!raw) {
    throw new Error('チャレンジの有効期限が切れているか無効です。');
  }
  await kv.delete(key);

  const meta = JSON.parse(raw) as StoredChallenge;
  if (meta.type !== expectedType) {
    throw new Error('チャレンジの種別が一致しません。');
  }
  if (expectedUid && meta.uid !== expectedUid) {
    throw new Error('ユーザー情報が一致しません。');
  }
  if (secret) {
    const cookieOk = await verifyChallengeCookieValue(
      request.headers.get('Cookie'),
      challenge,
      secret
    );
    if (!cookieOk) {
      throw new Error('チャレンジCookieの検証に失敗しました。');
    }
  }
}

async function getUserCredentialIds(kv: KVNamespaceLike, uid: string): Promise<string[]> {
  const raw = await kv.get(`user_creds:${uid}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function handlePasskeyRequest(
  request: Request,
  env: PasskeyEnv,
  pathname: string
): Promise<Response | null> {
  if (!pathname.startsWith('/api/auth/passkey')) {
    return null;
  }

  if (!env.PASSKEY_KV) {
    return json({ error: 'PASSKEY_KV バインディングが未設定です。' }, 503);
  }

  let sa: ServiceAccount;
  try {
    sa = parseServiceAccount(env);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Service account error' }, 503);
  }

  const kv = env.PASSKEY_KV;
  const { rpID, origin } = getRpConfig(request, env);

  try {
    // 1. Passkey 登録オプション発行（要ログイン）
    if (pathname === '/api/auth/passkey-register-options' && request.method === 'POST') {
      const user = await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
      const existingIds = await getUserCredentialIds(kv, user.uid);

      const options = await generateRegistrationOptions({
        rpName: 'かずひろ＆ゆうアプリ',
        rpID,
        userName: user.email || user.uid,
        userID: new TextEncoder().encode(user.uid),
        attestationType: 'none',
        excludeCredentials: existingIds.map((id) => ({ id })),
        authenticatorSelection: {
          residentKey: 'preferred',
          userVerification: 'preferred',
        },
      });

      const headers = await saveChallenge(
        kv,
        options.challenge,
        { type: 'register', uid: user.uid, createdAt: Date.now() },
        env.WEBAUTHN_CHALLENGE_SECRET
      );
      return json(options, 200, headers);
    }

    // 2. Passkey 登録検証・保存（要ログイン）
    if (pathname === '/api/auth/passkey-register-verify' && request.method === 'POST') {
      const user = await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
      const body = (await request.json()) as {
        response: RegistrationResponseJSON;
        label?: string;
      };
      if (!body?.response) {
        return json({ error: '登録レスポンスが不足しています。' }, 400);
      }

      const challenge = extractClientChallenge(body.response);
      await consumeChallenge(
        request,
        kv,
        challenge,
        'register',
        user.uid,
        env.WEBAUTHN_CHALLENGE_SECRET
      );

      const verification = await verifyRegistrationResponse({
        response: body.response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
      });

      if (!verification.verified || !verification.registrationInfo) {
        return json({ error: 'Passkey の登録検証に失敗しました。' }, 400);
      }

      const { credential, credentialDeviceType, credentialBackedUp } =
        verification.registrationInfo;

      const stored: StoredCredential = {
        id: credential.id,
        uid: user.uid,
        email: user.email,
        publicKey: uint8ArrayToBase64Url(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports,
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
        label: body.label?.trim() || 'この端末の Passkey',
        createdAt: Date.now(),
      };

      await kv.put(`cred:${credential.id}`, JSON.stringify(stored));
      const existingIds = await getUserCredentialIds(kv, user.uid);
      if (!existingIds.includes(credential.id)) {
        existingIds.push(credential.id);
        await kv.put(`user_creds:${user.uid}`, JSON.stringify(existingIds));
      }

      return json({
        verified: true,
        credential: {
          id: stored.id,
          label: stored.label,
          createdAt: stored.createdAt,
          deviceType: stored.deviceType,
        },
      });
    }

    // 3. 登録済み Passkey 一覧取得（要ログイン）
    if (pathname === '/api/auth/passkey-list' && request.method === 'GET') {
      const user = await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
      const ids = await getUserCredentialIds(kv, user.uid);
      const items = await Promise.all(
        ids.map(async (id) => {
          const raw = await kv.get(`cred:${id}`);
          if (!raw) return null;
          const cred = JSON.parse(raw) as StoredCredential;
          return {
            id: cred.id,
            label: cred.label,
            createdAt: cred.createdAt,
            deviceType: cred.deviceType,
          };
        })
      );
      return json({ passkeys: items.filter((x) => x !== null) });
    }

    // 4. 登録済み Passkey 削除（要ログイン）
    if (pathname === '/api/auth/passkey-delete' && request.method === 'POST') {
      const user = await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
      const body = (await request.json()) as { id?: string };
      if (!body?.id) {
        return json({ error: '削除対象の ID がありません。' }, 400);
      }
      const ids = await getUserCredentialIds(kv, user.uid);
      if (!ids.includes(body.id)) {
        return json({ error: '指定された Passkey が見つかりません。' }, 404);
      }
      await kv.delete(`cred:${body.id}`);
      const nextIds = ids.filter((id) => id !== body.id);
      await kv.put(`user_creds:${user.uid}`, JSON.stringify(nextIds));
      return json({ deleted: true });
    }

    // 5. Passkey ログインオプション発行（未ログイン）
    if (pathname === '/api/auth/passkey-options' && request.method === 'POST') {
      const options = await generateAuthenticationOptions({
        rpID,
        userVerification: 'preferred',
      });
      const headers = await saveChallenge(
        kv,
        options.challenge,
        { type: 'auth', createdAt: Date.now() },
        env.WEBAUTHN_CHALLENGE_SECRET
      );
      return json(options, 200, headers);
    }

    // 6. Passkey ログイン検証 → Firebase Custom Token 発行（未ログイン）
    if (pathname === '/api/auth/passkey-verify' && request.method === 'POST') {
      const body = (await request.json()) as AuthenticationResponseJSON;
      if (!body?.id || !body?.response) {
        return json({ error: '認証レスポンスが不足しています。' }, 400);
      }

      const challenge = extractClientChallenge(body);
      await consumeChallenge(
        request,
        kv,
        challenge,
        'auth',
        undefined,
        env.WEBAUTHN_CHALLENGE_SECRET
      );

      const rawCred = await kv.get(`cred:${body.id}`);
      if (!rawCred) {
        return json({ error: '登録されていない Passkey です。' }, 401);
      }
      const stored = JSON.parse(rawCred) as StoredCredential;
      if (!isEmailAllowed(stored.email, env.ALLOWED_EMAILS)) {
        return json({ error: 'このアカウントはアクセスを許可されていません。' }, 403);
      }

      const verification = await verifyAuthenticationResponse({
        response: body,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: {
          id: stored.id,
          publicKey: base64UrlToUint8Array(stored.publicKey),
          counter: stored.counter,
          transports: stored.transports,
        },
      });

      if (!verification.verified) {
        return json({ error: 'Passkey の署名検証に失敗しました。' }, 401);
      }

      stored.counter = verification.authenticationInfo.newCounter;
      await kv.put(`cred:${stored.id}`, JSON.stringify(stored));

      const customToken = await createFirebaseCustomToken(sa, stored.uid);
      return json({
        verified: true,
        customToken,
      });
    }

    return json({ error: 'Not found' }, 404);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Passkey 処理中にエラーが発生しました。' },
      400
    );
  }
}
