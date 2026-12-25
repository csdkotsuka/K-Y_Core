import { importPKCS8, SignJWT } from 'jose';
import {
  parseServiceAccount,
  verifyFirebaseIdToken,
  type PasskeyEnv,
} from './passkey';

export interface HealthSyncEnv extends PasskeyEnv {
  HEALTH_SYNC_SECRET?: string;
}

interface FirestoreFieldValue {
  stringValue?: string;
  doubleValue?: number;
  integerValue?: string;
}

interface FirestoreDoc {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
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

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getTodayJstYmd(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function getGoogleDatastoreToken(sa: {
  client_email: string;
  private_key: string;
}): Promise<string> {
  const privateKey = await importPKCS8(sa.private_key, 'RS256');
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({
    scope: 'https://www.googleapis.com/auth/datastore',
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

function extractNumber(field?: FirestoreFieldValue): number | null {
  if (!field) return null;
  if (typeof field.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  if (typeof field.integerValue === 'string') {
    const n = Number(field.integerValue);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function toSafeNum(val: unknown, decimals = 1): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

/**
 * iOS ショートカット（Authorization: Bearer <HEALTH_SYNC_SECRET> または X-Health-Sync-Key）
 * もしくはアプリからの Firebase ID トークンで認証する
 */
async function authenticateHealthSync(
  request: Request,
  env: HealthSyncEnv,
  projectId: string
): Promise<boolean> {
  const secret = env.HEALTH_SYNC_SECRET?.trim();
  if (secret) {
    const headerKey = request.headers.get('X-Health-Sync-Key')?.trim() || '';
    const authHeader = request.headers.get('Authorization')?.trim() || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (
      (headerKey && timingSafeEqual(headerKey, secret)) ||
      (bearer && timingSafeEqual(bearer, secret))
    ) {
      return true;
    }
  }

  try {
    await verifyFirebaseIdToken(request, projectId, env.ALLOWED_EMAILS);
    return true;
  } catch {
    return false;
  }
}

/**
 * iOS ショートカット連携用エンドポイント
 * - POST /api/health-sync: Apple ヘルスケアの体重・歩数・消費カロリー等を Firestore healthMetrics へ保存
 * - GET  /api/health-sync?person=kazuhiro&date=YYYY-MM-DD: ヘルスケア記録 + 当日の食事栄養合計を返す（ウィジェット/ショートカット表示用）
 */
export async function handleHealthSyncRequest(
  request: Request,
  env: HealthSyncEnv,
  pathname: string,
  url: URL
): Promise<Response | null> {
  if (pathname !== '/api/health-sync') {
    return null;
  }

  let sa: ReturnType<typeof parseServiceAccount>;
  try {
    sa = parseServiceAccount(env);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'サービスアカウントが未設定です。' },
      503
    );
  }

  const authorized = await authenticateHealthSync(request, env, sa.project_id);
  if (!authorized) {
    return json(
      {
        error:
          '認証に失敗しました。HEALTH_SYNC_SECRET（Bearer / X-Health-Sync-Key）または Firebase ID トークンを指定してください。',
      },
      401
    );
  }

  const accessToken = await getGoogleDatastoreToken(sa);
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;

  if (request.method === 'POST') {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      const person = body.person === 'yu' ? 'yu' : 'kazuhiro';
      const rawDate = typeof body.date === 'string' ? body.date.trim() : '';
      const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayJstYmd();

      const weightKg = toSafeNum(body.weightKg ?? body.weight, 1);
      const steps = toSafeNum(body.steps, 0);
      const activeEnergyKcal = toSafeNum(
        body.activeEnergyKcal ?? body.activeEnergy ?? body.burnedCalories,
        0
      );
      const bodyFatPct = toSafeNum(body.bodyFatPct ?? body.bodyFat, 1);
      const sleepHours = toSafeNum(body.sleepHours ?? body.sleep, 1);

      const fields: Record<string, FirestoreFieldValue> = {
        person: { stringValue: person },
        date: { stringValue: date },
        updatedAt: { integerValue: String(Date.now()) },
      };
      const updateMask: string[] = ['person', 'date', 'updatedAt'];

      if (weightKg !== null) {
        fields.weightKg = { doubleValue: weightKg };
        updateMask.push('weightKg');
      }
      if (steps !== null) {
        fields.steps = { integerValue: String(Math.round(steps)) };
        updateMask.push('steps');
      }
      if (activeEnergyKcal !== null) {
        fields.activeEnergyKcal = { integerValue: String(Math.round(activeEnergyKcal)) };
        updateMask.push('activeEnergyKcal');
      }
      if (bodyFatPct !== null) {
        fields.bodyFatPct = { doubleValue: bodyFatPct };
        updateMask.push('bodyFatPct');
      }
      if (sleepHours !== null) {
        fields.sleepHours = { doubleValue: sleepHours };
        updateMask.push('sleepHours');
      }

      const docId = `${person}_${date}`;
      const maskParams = updateMask
        .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
        .join('&');

      const patchRes = await fetch(
        `${baseUrl}/healthMetrics/${encodeURIComponent(docId)}?${maskParams}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ fields }),
        }
      );

      if (!patchRes.ok) {
        const errText = await patchRes.text().catch(() => '');
        return json(
          { error: `保存に失敗しました (${patchRes.status}): ${errText.slice(0, 140)}` },
          502
        );
      }

      return json({
        saved: true,
        id: docId,
        person,
        date,
        weightKg,
        steps,
        activeEnergyKcal,
        bodyFatPct,
        sleepHours,
      });
    } catch (err) {
      return json(
        { error: err instanceof Error ? err.message : 'リクエスト解析エラー' },
        400
      );
    }
  }

  if (request.method === 'GET') {
    try {
      const person = url.searchParams.get('person') === 'yu' ? 'yu' : 'kazuhiro';
      const rawDate = (url.searchParams.get('date') || '').trim();
      const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayJstYmd();
      const docId = `${person}_${date}`;

      const [healthRes, mealQueryRes] = await Promise.all([
        fetch(`${baseUrl}/healthMetrics/${encodeURIComponent(docId)}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch(`${baseUrl}:runQuery`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'mealLogs' }],
              where: {
                compositeFilter: {
                  op: 'AND',
                  filters: [
                    {
                      fieldFilter: {
                        field: { fieldPath: 'date' },
                        op: 'EQUAL',
                        value: { stringValue: date },
                      },
                    },
                    {
                      fieldFilter: {
                        field: { fieldPath: 'person' },
                        op: 'EQUAL',
                        value: { stringValue: person },
                      },
                    },
                  ],
                },
              },
            },
          }),
        }),
      ]);

      let health: Record<string, number | null> = {
        weightKg: null,
        steps: null,
        activeEnergyKcal: null,
        bodyFatPct: null,
        sleepHours: null,
      };
      if (healthRes.ok) {
        const docData = (await healthRes.json()) as FirestoreDoc;
        const f = docData.fields;
        health = {
          weightKg: extractNumber(f?.weightKg),
          steps: extractNumber(f?.steps),
          activeEnergyKcal: extractNumber(f?.activeEnergyKcal),
          bodyFatPct: extractNumber(f?.bodyFatPct),
          sleepHours: extractNumber(f?.sleepHours),
        };
      }

      let calories = 0;
      let protein = 0;
      let fat = 0;
      let carbs = 0;
      let count = 0;

      if (mealQueryRes.ok) {
        const rows = (await mealQueryRes.json()) as Array<{ document?: FirestoreDoc }>;
        for (const row of rows) {
          const f = row.document?.fields;
          if (!f) continue;
          calories += extractNumber(f.calories) || 0;
          protein += extractNumber(f.protein) || 0;
          fat += extractNumber(f.fat) || 0;
          carbs += extractNumber(f.carbs) || 0;
          count += 1;
        }
      }

      const goalCalories = person === 'yu' ? 1700 : 2200;
      const roundedCal = Math.round(calories);

      return json({
        person,
        date,
        health,
        nutrition: {
          calories: roundedCal,
          goalCalories,
          remainingCalories: goalCalories - roundedCal,
          protein: Math.round(protein * 10) / 10,
          fat: Math.round(fat * 10) / 10,
          carbs: Math.round(carbs * 10) / 10,
          count,
        },
      });
    } catch (err) {
      return json(
        { error: err instanceof Error ? err.message : '取得エラー' },
        500
      );
    }
  }

  return json({ error: 'Method not allowed' }, 405);
}
