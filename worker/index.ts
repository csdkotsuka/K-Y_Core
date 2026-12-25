import { handleCalendarRequest, type CalendarEnv } from './calendar';
import {
  callGeminiGenerateContent,
  handleAnalyzeMeal,
  handleGeminiAssistant,
  handleGeminiLiveToken,
  handleGeminiMediaAnalyze,
  handleMealWeeklyReview,
  handleResolvePlace,
} from './gemini';
import { handleHealthSyncRequest, type HealthSyncEnv } from './healthSync';
import { handleInvoiceDriveUpload, type InvoiceDriveEnv } from './invoiceDrive';
import { handleNotifyRequest } from './notify';
import {
  handlePasskeyRequest,
  parseServiceAccount,
  verifyFirebaseIdToken,
} from './passkey';

interface Env extends CalendarEnv, HealthSyncEnv, InvoiceDriveEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  GEMINI_API_KEY?: string;
}

interface ScanRequestBody {
  imageBase64: string;
  mimeType: string;
  categories: Array<{ id: string; name: string; type: 'income' | 'expense' }>;
  taxRates: Array<{ rate: number; label: string }>;
}

const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

const MAX_IMAGE_BASE64_LENGTH = 10 * 1024 * 1024; // ~7.5MB binary

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function sanitizePromptToken(value: unknown, maxLen = 60): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\u0000-\u001F\u007F`]/g, ' ').trim().slice(0, maxLen);
}

function withSecurityHeaders(response: Response, isApi: boolean): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
  if (isApi) {
    headers.set('Cache-Control', 'no-store');
  } else {
    const contentType = headers.get('Content-Type') || '';
    if (contentType.includes('text/html')) {
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
    headers.set(
      'Content-Security-Policy',
      "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
    );
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleScanReceipt(request: Request, env: Env): Promise<Response> {
  try {
    const sa = parseServiceAccount(env);
    await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : '認証が必要です。' },
      401
    );
  }

  try {
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) {
      return jsonResponse(
        { error: 'GEMINI_API_KEY が Cloudflare の環境変数に設定されていません。' },
        503
      );
    }

    const body = (await request.json()) as Partial<ScanRequestBody>;
    if (!body.imageBase64 || typeof body.imageBase64 !== 'string') {
      return jsonResponse({ error: '画像データがありません。' }, 400);
    }
    if (body.imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
      return jsonResponse({ error: '画像サイズが大きすぎます（上限約7.5MB）。' }, 413);
    }

    const mimeType = (body.mimeType || 'image/jpeg').trim().toLowerCase();
    if (!ALLOWED_RECEIPT_MIME_TYPES.has(mimeType)) {
      return jsonResponse({ error: '対応していない画像形式です。' }, 400);
    }

    const safeCategories = Array.isArray(body.categories) ? body.categories.slice(0, 100) : [];
    const safeTaxRates = Array.isArray(body.taxRates) ? body.taxRates.slice(0, 20) : [];

    const categoryList = safeCategories
      .map((c) => {
        const id = sanitizePromptToken(c?.id, 40);
        const name = sanitizePromptToken(c?.name, 40);
        const type = c?.type === 'income' ? 'income' : 'expense';
        return id && name ? `- ${id}: ${name} (${type})` : '';
      })
      .filter(Boolean)
      .join('\n');

    const taxList = safeTaxRates
      .map((t) => {
        const rate = Number(t?.rate);
        const label = sanitizePromptToken(t?.label, 40);
        return Number.isFinite(rate) ? `${rate}% (${label})` : '';
      })
      .filter(Boolean)
      .join(', ');

    const prompt = `
あなたは日本の確定申告および法人会計に精通したレシートOCR・自動仕訳アシスタントです。
添付されたレシート・領収書画像を読み取り、必ず以下のJSON形式のみを返してください。

利用可能なカテゴリID:
${categoryList}

利用可能な税率: ${taxList}

出力JSONスキーマ:
{
  "date": "YYYY-MM-DD (読み取れない場合は今日の日付)",
  "title": "店舗名・取引先名（簡潔に）",
  "amount": 合計金額（税込の整数）,
  "taxRate": 主たる税率の数値 (10, 8, 0 のいずれか),
  "taxBreakdowns": [{"rate": 10, "amount": 1000, "label": "10%対象"}],
  "isQualifiedInvoice": Tから始まる13桁の登録番号が記載されていればtrue、なければfalse,
  "type": "expense" または "income",
  "categoryId": 上記カテゴリIDから最も適切なものを1つ選択,
  "ownerSuggestion": "shared" | "kazuhiro" | "yu" (通常は "shared"),
  "confidence": 0.0から1.0の信頼度,
  "memo": "品目の要約（20文字以内）"
}
`;

    const result = await callGeminiGenerateContent(apiKey, {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: body.imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    if (!result.ok) {
      const detail = result.detail ? `: ${sanitizePromptToken(result.detail, 140)}` : '';
      return jsonResponse(
        { error: `AI解析サービスでエラーが発生しました (${result.status})${detail}` },
        502
      );
    }

    const geminiData = result.data as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return jsonResponse({ error: 'AIから有効な結果が返りませんでした。' }, 502);
    }

    return new Response(rawText, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Server error' },
      500
    );
  }
}

const GITHUB_COMMITS_URL =
  'https://api.github.com/repos/csdkotsuka/K-Y_Core/commits?per_page=100&sha=main';

function formatJstDate(isoDate?: string): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

async function handleChangelog(env: Env, url: URL): Promise<Response> {
  try {
    const ghRes = await fetch(GITHUB_COMMITS_URL, {
      headers: {
        'User-Agent': 'ky-core-app',
        Accept: 'application/vnd.github+json',
      },
    });
    if (ghRes.ok) {
      const commits = (await ghRes.json()) as Array<{
        sha?: string;
        commit?: {
          message?: string;
          author?: { date?: string };
          committer?: { date?: string };
        };
      }>;
      const items = commits
        .map((c) => {
          const rawMsg = c.commit?.message || '';
          const summary = rawMsg.split('\n')[0]?.trim() || '';
          const date = formatJstDate(
            c.commit?.author?.date || c.commit?.committer?.date
          );
          return {
            sha: (c.sha || '').slice(0, 7),
            date,
            summary,
          };
        })
        .filter((item) => item.date && item.summary);
      if (items.length > 0) {
        return jsonResponse({ source: 'github', items });
      }
    }
  } catch {
    // GitHub API が利用できない場合はビルド時生成の changelog.json にフォールバック
  }

  try {
    const assetRes = await env.ASSETS.fetch(
      new Request(new URL('/changelog.json', url.origin))
    );
    if (assetRes.ok) {
      const data = await assetRes.json();
      return jsonResponse(data);
    }
  } catch {
    // ignore
  }

  return jsonResponse({ source: 'none', items: [] });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const isApi = url.pathname.startsWith('/api/');

    if (url.pathname === '/api/changelog' && request.method === 'GET') {
      return withSecurityHeaders(await handleChangelog(env, url), true);
    }

    if (url.pathname === '/api/scan-receipt' && request.method === 'POST') {
      return withSecurityHeaders(await handleScanReceipt(request, env), true);
    }

    if (url.pathname === '/api/analyze-meal' && request.method === 'POST') {
      return withSecurityHeaders(await handleAnalyzeMeal(request, env), true);
    }

    if (url.pathname === '/api/resolve-place' && request.method === 'POST') {
      return withSecurityHeaders(await handleResolvePlace(request, env), true);
    }

    if (url.pathname === '/api/meal-weekly-review' && request.method === 'POST') {
      return withSecurityHeaders(await handleMealWeeklyReview(request, env), true);
    }

    if (url.pathname === '/api/gemini-assistant' && request.method === 'POST') {
      return withSecurityHeaders(await handleGeminiAssistant(request, env), true);
    }

    if (url.pathname === '/api/gemini-media-analyze' && request.method === 'POST') {
      return withSecurityHeaders(await handleGeminiMediaAnalyze(request, env), true);
    }

    if (url.pathname === '/api/gemini-live-token' && request.method === 'POST') {
      return withSecurityHeaders(await handleGeminiLiveToken(request, env), true);
    }

    if (url.pathname === '/api/invoice/upload-drive' && request.method === 'POST') {
      return withSecurityHeaders(await handleInvoiceDriveUpload(request, env), true);
    }

    const passkeyResponse = await handlePasskeyRequest(request, env, url.pathname);
    if (passkeyResponse) {
      return withSecurityHeaders(passkeyResponse, true);
    }

    const calendarResponse = await handleCalendarRequest(request, env, url.pathname, url);
    if (calendarResponse) {
      return withSecurityHeaders(calendarResponse, true);
    }

    const healthSyncResponse = await handleHealthSyncRequest(
      request,
      env,
      url.pathname,
      url
    );
    if (healthSyncResponse) {
      return withSecurityHeaders(healthSyncResponse, true);
    }

    const notifyResponse = await handleNotifyRequest(request, env, url.pathname);
    if (notifyResponse) {
      return withSecurityHeaders(notifyResponse, true);
    }

    const assetRes = await env.ASSETS.fetch(request);
    return withSecurityHeaders(assetRes, isApi);
  },
};
