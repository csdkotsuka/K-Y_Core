import { handleCalendarRequest, type CalendarEnv } from './calendar';
import { handleNotifyRequest } from './notify';
import { handlePasskeyRequest } from './passkey';

interface Env extends CalendarEnv {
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

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleScanReceipt(request: Request, env: Env): Promise<Response> {
  try {
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) {
      return jsonResponse(
        { error: 'GEMINI_API_KEY が Cloudflare の環境変数に設定されていません。' },
        503
      );
    }

    const body = (await request.json()) as ScanRequestBody;
    if (!body.imageBase64) {
      return jsonResponse({ error: '画像データがありません。' }, 400);
    }

    const categoryList = body.categories
      .map((c) => `- ${c.id}: ${c.name} (${c.type})`)
      .join('\n');
    const taxList = body.taxRates.map((t) => `${t.rate}% (${t.label})`).join(', ');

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

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: body.mimeType || 'image/jpeg',
                  data: body.imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errDetail = await geminiRes.text();
      return jsonResponse({ error: `Gemini API エラー: ${errDetail}` }, 502);
    }

    const geminiData = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return jsonResponse({ error: 'AIから有効な結果が返りませんでした。' }, 502);
    }

    return new Response(rawText, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Server error' },
      500
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/scan-receipt' && request.method === 'POST') {
      return handleScanReceipt(request, env);
    }

    const passkeyResponse = await handlePasskeyRequest(request, env, url.pathname);
    if (passkeyResponse) {
      return passkeyResponse;
    }

    const calendarResponse = await handleCalendarRequest(request, env, url.pathname, url);
    if (calendarResponse) {
      return calendarResponse;
    }

    const notifyResponse = await handleNotifyRequest(request, env, url.pathname);
    if (notifyResponse) {
      return notifyResponse;
    }

    return env.ASSETS.fetch(request);
  },
};
