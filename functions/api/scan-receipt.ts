interface Env {
  GEMINI_API_KEY?: string;
}

interface ScanRequestBody {
  imageBase64: string;
  mimeType: string;
  categories: Array<{ id: string; name: string; type: 'income' | 'expense' }>;
  taxRates: Array<{ rate: number; label: string }>;
}

export const onRequestPost = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: 'GEMINI_API_KEY が Cloudflare の環境変数に設定されていません。',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = (await context.request.json()) as ScanRequestBody;
    if (!body.imageBase64) {
      return new Response(JSON.stringify({ error: '画像データがありません。' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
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
      return new Response(
        JSON.stringify({ error: `Gemini API エラー: ${errDetail}` }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const geminiData = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return new Response(JSON.stringify({ error: 'AIから有効な結果が返りませんでした。' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(rawText, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
