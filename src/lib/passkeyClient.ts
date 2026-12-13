import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  WebAuthnError,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { signInWithCustomToken, type User } from 'firebase/auth';
import { auth } from './firebase';

export interface PasskeySummary {
  id: string;
  label: string;
  createdAt: number;
  deviceType: string;
}

export function isPasskeySupported(): boolean {
  return typeof window !== 'undefined' && browserSupportsWebAuthn();
}

function formatPasskeyError(err: unknown): string {
  if (err instanceof WebAuthnError) {
    if (err.code === 'ERROR_CEREMONY_ABORTED' || err.name === 'NotAllowedError') {
      return `生体認証・Passkey 操作が中断されました（${err.code}: ${err.message}）。`;
    }
    if (err.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') {
      return 'この端末の Passkey はすでに登録されています。';
    }
    return `Passkey エラー (${err.code}): ${err.message}`;
  }
  if (err instanceof Error) {
    if (err.name === 'NotAllowedError') {
      return `生体認証・Passkey 操作が許可されませんでした（${err.message}）。`;
    }
    return err.message;
  }
  return 'Passkey の処理に失敗しました。';
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `サーバーエラー (${res.status})`);
  }
  return data;
}

export async function loginWithPasskey(): Promise<void> {
  if (!auth) {
    throw new Error('Firebase が設定されていません。');
  }
  try {
    const optionsRes = await fetch('/api/auth/passkey-options', {
      method: 'POST',
      credentials: 'same-origin',
    });
    const optionsJSON = await parseJsonOrThrow<PublicKeyCredentialRequestOptionsJSON>(optionsRes);

    const authResponse = await startAuthentication({ optionsJSON });

    const verifyRes = await fetch('/api/auth/passkey-verify', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(authResponse),
    });
    const { customToken } = await parseJsonOrThrow<{
      verified: boolean;
      customToken: string;
    }>(verifyRes);

    await signInWithCustomToken(auth, customToken);
  } catch (err) {
    throw new Error(formatPasskeyError(err));
  }
}

export async function registerPasskey(user: User, label?: string): Promise<PasskeySummary> {
  try {
    const idToken = await user.getIdToken();
    const optionsRes = await fetch('/api/auth/passkey-register-options', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    const optionsJSON =
      await parseJsonOrThrow<PublicKeyCredentialCreationOptionsJSON>(optionsRes);

    const regResponse = await startRegistration({ optionsJSON });

    const verifyRes = await fetch('/api/auth/passkey-register-verify', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ response: regResponse, label }),
    });
    const result = await parseJsonOrThrow<{
      verified: boolean;
      credential: PasskeySummary;
    }>(verifyRes);

    return result.credential;
  } catch (err) {
    throw new Error(formatPasskeyError(err));
  }
}

export async function listPasskeys(user: User): Promise<PasskeySummary[]> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/auth/passkey-list', {
    method: 'GET',
    credentials: 'same-origin',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  const data = await parseJsonOrThrow<{ passkeys: PasskeySummary[] }>(res);
  return data.passkeys;
}

export async function deletePasskey(user: User, id: string): Promise<void> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/auth/passkey-delete', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ id }),
  });
  await parseJsonOrThrow<{ deleted: boolean }>(res);
}
