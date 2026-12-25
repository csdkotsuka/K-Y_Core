import { parseServiceAccount, verifyFirebaseIdToken } from './passkey';
import type { CalendarEnv } from './calendar';

export interface GeminiEnv extends CalendarEnv {
  GEMINI_API_KEY?: string;
}

interface AssistantCategoryInput {
  id: string;
  name: string;
  type: 'income' | 'expense';
}

interface AssistantRequestBody {
  transcript: string;
  todayDate?: string;
  currentRole?: 'kazuhiro' | 'yu';
  categories?: AssistantCategoryInput[];
}

interface MediaAnalyzeRequestBody {
  mediaBase64: string;
  mimeType: string;
  mode: 'summary' | 'deep_dive';
  customQuestion?: string;
}

const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/mpeg',
  'video/3gpp',
]);

// Cloudflare Workers のメモリ上限を考慮し、Base64で約24MB（実バイナリ約18MB）を上限とする
const MAX_MEDIA_BASE64_LENGTH = 24 * 1024 * 1024;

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

function sanitizeText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

const GEMINI_MODEL_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
] as const;

export async function callGeminiGenerateContent(
  apiKey: string,
  payload: Record<string, unknown>
): Promise<
  | { ok: true; data: unknown; model: string }
  | { ok: false; status: number; detail: string }
> {
  let lastStatus = 502;
  let lastDetail = '';

  for (const model of GEMINI_MODEL_CANDIDATES) {
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const res = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = await res.json();
      return { ok: true, data, model };
    }

    lastStatus = res.status;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      lastDetail = errJson?.error?.message || '';
    } catch {
      lastDetail = '';
    }

    // 404 (モデル未対応/廃止) の場合のみ次の候補モデルへフォールバック
    if (res.status !== 404) {
      break;
    }
  }

  return { ok: false, status: lastStatus, detail: lastDetail };
}

async function authenticateRequest(request: Request, env: GeminiEnv): Promise<Response | null> {
  try {
    const sa = parseServiceAccount(env);
    await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
    return null;
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : '認証が必要です。' },
      401
    );
  }
}

/**
 * 音声・テキスト指示を Gemini Function Calling で構造化タスクへ変換する
 */
export async function handleGeminiAssistant(
  request: Request,
  env: GeminiEnv
): Promise<Response> {
  const authError = await authenticateRequest(request, env);
  if (authError) return authError;

  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY が Cloudflare の環境変数に設定されていません。' },
      503
    );
  }

  try {
    const body = (await request.json()) as Partial<AssistantRequestBody>;
    const transcript = sanitizeText(body.transcript, 1000);
    if (!transcript) {
      return jsonResponse({ error: '指示内容（テキスト）が空です。' }, 400);
    }

    const todayDate = sanitizeText(body.todayDate, 20) || new Date().toISOString().slice(0, 10);
    const currentRole = body.currentRole === 'yu' ? 'yu' : 'kazuhiro';
    const currentName = currentRole === 'yu' ? 'ゆう' : 'かずひろ';

    const safeCategories = Array.isArray(body.categories) ? body.categories.slice(0, 50) : [];
    const categoryGuide = safeCategories
      .map((c) => {
        const id = sanitizeText(c?.id, 40);
        const name = sanitizeText(c?.name, 40);
        const type = c?.type === 'income' ? 'income' : 'expense';
        return id && name ? `- ${id}: ${name} (${type})` : '';
      })
      .filter(Boolean)
      .join('\n');

    const systemInstruction = `あなたは「かずひろ」と「ゆう」の2人専用アプリに組み込まれたAIアシスタントです。
現在の操作ユーザーは「${currentName} (${currentRole})」、今日の日付は ${todayDate}（日本時間）です。
ユーザーの発話・テキスト指示から意図を正確に読み取り、適切な関数（Function Calling）を1つ呼び出してください。

判断基準:
- 「〜を買う」「〜をやる」「ゴミ出し」「手続き」などタスク・やること → add_todo
- 「明日15時に歯医者」「来週土曜にランチ」「予定を入れて」など日時を伴う予定 → add_calendar_event
- 「〜が欲しい」「〜に行きたい」「〜を食べたい」など願い・ほしいものリスト → add_wishlist_item
- 「コンビニで500円払った」「売上3万円」「交通費1200円」などお金の収支 → add_transaction

日付の解釈:
- 「今日」=${todayDate}、「明日」「明後日」「来週〇曜」などは ${todayDate} を基準に YYYY-MM-DD 形式へ変換してください。
- 時刻が指定されていないカレンダー予定は allDay=true にしてください。時刻が指定されている場合は allDay=false とし、終了時刻が未指定なら開始時刻の1時間後にしてください。

収支カテゴリID一覧:
${categoryGuide || '- cat-supplies: 消耗品・機材 (expense)\n- cat-sales: 売上・報酬 (income)'}

どの操作にも当てはまらない雑談や情報不足の場合は関数を呼ばず、簡潔に聞き返すか案内を日本語で返してください。`;

    const tools = [
      {
        functionDeclarations: [
          {
            name: 'add_todo',
            description: 'ふたりToDoに新しいタスク・やることを追加する',
            parameters: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING', description: 'ToDoのタイトル（簡潔に）' },
                dueDate: { type: 'STRING', description: '期限日 YYYY-MM-DD（指定がなければ省略可）' },
                assignee: {
                  type: 'STRING',
                  enum: ['shared', 'kazuhiro', 'yu'],
                  description: '担当者。指定がなければ shared',
                },
                priority: {
                  type: 'STRING',
                  enum: ['high', 'normal', 'low'],
                  description: '優先度。急ぎなら high、通常は normal',
                },
                memo: { type: 'STRING', description: '補足メモ（あれば）' },
              },
              required: ['title'],
            },
          },
          {
            name: 'add_calendar_event',
            description: 'カレンダーに新しい予定を追加する',
            parameters: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING', description: '予定のタイトル' },
                date: { type: 'STRING', description: '予定日 YYYY-MM-DD' },
                allDay: { type: 'BOOLEAN', description: '終日予定なら true、時間指定ありなら false' },
                startTime: { type: 'STRING', description: '開始時刻 HH:mm（allDay=false のとき）' },
                endTime: { type: 'STRING', description: '終了時刻 HH:mm（allDay=false のとき）' },
                location: { type: 'STRING', description: '場所（あれば）' },
                memo: { type: 'STRING', description: 'メモ（あれば）' },
              },
              required: ['title', 'date', 'allDay'],
            },
          },
          {
            name: 'add_wishlist_item',
            description: 'ウィッシュリストにほしいモノ・行きたい場所・食べたいモノ等を追加する',
            parameters: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING', description: 'ウィッシュリストの項目名' },
                category: {
                  type: 'STRING',
                  enum: ['item', 'place', 'food', 'experience', 'other'],
                  description: 'カテゴリ（モノ=item, 場所=place, グルメ=food, 体験=experience, その他=other）',
                },
                priceEstimate: { type: 'NUMBER', description: '予算・目安金額（円、わかれば）' },
                addedBy: {
                  type: 'STRING',
                  enum: ['shared', 'kazuhiro', 'yu'],
                  description: '追加者。指定がなければ現在ユーザーまたは shared',
                },
                memo: { type: 'STRING', description: 'メモ（あれば）' },
              },
              required: ['title'],
            },
          },
          {
            name: 'add_transaction',
            description: '収支・会計に収入または支出を記録する',
            parameters: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING', description: '内容・店名・取引名' },
                amount: { type: 'NUMBER', description: '金額（税込の正の整数）' },
                type: {
                  type: 'STRING',
                  enum: ['expense', 'income'],
                  description: '支出は expense、収入・売上は income',
                },
                date: { type: 'STRING', description: '取引日 YYYY-MM-DD' },
                categoryId: { type: 'STRING', description: '利用可能なカテゴリIDから最も適切なものを1つ選択' },
                owner: {
                  type: 'STRING',
                  enum: ['shared', 'kazuhiro', 'yu'],
                  description: '帰属。指定がなければ shared',
                },
                paymentSource: {
                  type: 'STRING',
                  enum: ['shared_pool', 'kazuhiro', 'yu'],
                  description: '支払元・入金先。指定がなければ shared_pool',
                },
                taxRate: { type: 'NUMBER', description: '税率（10, 8, 0 のいずれか。不明なら10）' },
                memo: { type: 'STRING', description: 'メモ（あれば）' },
              },
              required: ['title', 'amount', 'type', 'date', 'categoryId'],
            },
          },
        ],
      },
    ];

    const result = await callGeminiGenerateContent(apiKey, {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: transcript }] }],
      tools,
      toolConfig: {
        functionCallingConfig: {
          mode: 'AUTO',
        },
      },
    });

    if (!result.ok) {
      const detail = result.detail ? `: ${sanitizeText(result.detail, 140)}` : '';
      return jsonResponse(
        { error: `AI解析サービスでエラーが発生しました (${result.status})${detail}` },
        502
      );
    }

    const geminiData = result.data as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            functionCall?: {
              name?: string;
              args?: Record<string, unknown>;
            };
          }>;
        };
      }>;
    };

    const parts = geminiData.candidates?.[0]?.content?.parts || [];
    const fnPart = parts.find((p) => p.functionCall && p.functionCall.name);
    if (fnPart?.functionCall?.name) {
      return jsonResponse({
        action: fnPart.functionCall.name,
        args: fnPart.functionCall.args || {},
      });
    }

    const replyText = parts
      .map((p) => p.text)
      .filter(Boolean)
      .join('\n')
      .trim();

    return jsonResponse({
      action: 'none',
      message:
        replyText ||
        '操作を特定できませんでした。「明日15時に歯医者」「牛乳を買うをToDoに追加」「ランチ1500円」のように話しかけてみてください。',
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Server error' },
      500
    );
  }
}

/**
 * 写真・動画ファイルを Gemini で分析する（要約 / 深掘り解説）
 */
export async function handleGeminiMediaAnalyze(
  request: Request,
  env: GeminiEnv
): Promise<Response> {
  const authError = await authenticateRequest(request, env);
  if (authError) return authError;

  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY が Cloudflare の環境変数に設定されていません。' },
      503
    );
  }

  try {
    const body = (await request.json()) as Partial<MediaAnalyzeRequestBody>;
    if (!body.mediaBase64 || typeof body.mediaBase64 !== 'string') {
      return jsonResponse({ error: '写真または動画データがありません。' }, 400);
    }
    if (body.mediaBase64.length > MAX_MEDIA_BASE64_LENGTH) {
      return jsonResponse(
        { error: 'ファイルサイズが大きすぎます（上限約18MB）。短い動画や圧縮画像でお試しください。' },
        413
      );
    }

    const mimeType = (body.mimeType || 'image/jpeg').trim().toLowerCase();
    if (!ALLOWED_MEDIA_MIME_TYPES.has(mimeType)) {
      return jsonResponse({ error: `対応していない形式です (${mimeType})` }, 400);
    }

    const mode = body.mode === 'deep_dive' ? 'deep_dive' : 'summary';
    const customQuestion = sanitizeText(body.customQuestion, 300);

    const modeInstruction =
      mode === 'summary'
        ? `【要約モード】
写真や動画の内容を、要点だけを3〜5個の簡潔な箇条書き・短い文章で分かりやすくまとめてください。
静かな場所でもパッと読めるよう、簡潔・明瞭な日本語で書いてください。`
        : `【深掘り解説モード】
博物館の展示物、建築、自然、商品、料理、書類など、写っているものの背景知識・歴史・見どころ・豆知識まで詳しく分かりやすく解説してください。
2人で画面を見ながら「へぇ〜！」と楽しめるよう、見出しや箇条書きを使って読みやすく構成してください。`;

    const questionPart = customQuestion
      ? `\nユーザーからの追加質問・注目ポイント:\n「${customQuestion}」\nこの質問にもしっかり答えてください。`
      : '';

    const prompt = `あなたは「かずひろ」と「ゆう」の2人専用アプリに組み込まれたマルチモーダルAIガイドです。
添付された写真または動画を解析し、必ず以下のJSON形式のみで返してください。

${modeInstruction}${questionPart}

出力JSONスキーマ:
{
  "title": "内容を表す短いタイトル（20文字以内。例：縄文土器の解説、ランチのパスタ）",
  "analysis": "解説本文（読みやすい改行・箇条書きを含めたプレーンテキスト。Markdownの#や**記号は使わず、「・」「■」などを使って読みやすく整形）"
}`;

    const result = await callGeminiGenerateContent(apiKey, {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: body.mediaBase64,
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
      const detail = result.detail ? `: ${sanitizeText(result.detail, 140)}` : '';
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

    let parsed: { title?: string; analysis?: string } = {};
    try {
      parsed = JSON.parse(rawText) as { title?: string; analysis?: string };
    } catch {
      parsed = { title: 'AI分析結果', analysis: rawText };
    }

    return jsonResponse({
      title: sanitizeText(parsed.title, 60) || 'AI分析結果',
      analysis: typeof parsed.analysis === 'string' ? parsed.analysis.trim() : rawText,
      mode,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Server error' },
      500
    );
  }
}

const GEMINI_LIVE_MODEL_CANDIDATES = [
  'models/gemini-live-1',
  'models/gemini-4-live',
  'models/gemini-3.8-live',
] as const;

const GEMINI_LIVE_WS_URL =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';

/**
 * Gemini Live API 接続用の短命 Ephemeral Token を発行する
 * - APIキー本体はブラウザへ渡さず、1回限り・有効期限30分の制約付きトークンのみを返す
 */
export async function handleGeminiLiveToken(
  request: Request,
  env: GeminiEnv
): Promise<Response> {
  const authError = await authenticateRequest(request, env);
  if (authError) return authError;

  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY が Cloudflare の環境変数に設定されていません。' },
      503
    );
  }

  try {
    let currentRole = 'kazuhiro';
    let mode: 'live_guide' | 'app_control' = 'live_guide';
    let todayDate = new Date().toISOString().slice(0, 10);
    let safeCategories: AssistantCategoryInput[] = [];
    let safeInvoiceParties: string[] = [];
    let safeInvoicePresets: Array<{ name: string; amount: number }> = [];

    try {
      const body = (await request.json()) as {
        currentRole?: string;
        mode?: string;
        todayDate?: string;
        categories?: AssistantCategoryInput[];
        invoiceParties?: unknown[];
        invoiceItemPresets?: Array<{ name?: unknown; amount?: unknown }>;
      };
      if (body?.currentRole === 'yu') currentRole = 'yu';
      if (body?.mode === 'app_control') mode = 'app_control';
      if (typeof body?.todayDate === 'string' && body.todayDate) {
        todayDate = sanitizeText(body.todayDate, 20);
      }
      if (Array.isArray(body?.categories)) {
        safeCategories = body.categories.slice(0, 50);
      }
      if (Array.isArray(body?.invoiceParties)) {
        safeInvoiceParties = body.invoiceParties
          .map((p) => sanitizeText(p, 60))
          .filter(Boolean)
          .slice(0, 50);
      }
      if (Array.isArray(body?.invoiceItemPresets)) {
        safeInvoicePresets = body.invoiceItemPresets
          .map((pr) => ({
            name: sanitizeText(pr?.name, 60),
            amount: Number(pr?.amount) || 0,
          }))
          .filter((pr) => Boolean(pr.name))
          .slice(0, 50);
      }
    } catch {
      // body なしでも許容
    }

    const currentName = currentRole === 'yu' ? 'ゆう' : 'かずひろ';
    const nowMs = Date.now();
    const expireTime = new Date(nowMs + 30 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(nowMs + 2 * 60 * 1000).toISOString();

    const categoryGuide = safeCategories
      .map((c) => {
        const id = sanitizeText(c?.id, 40);
        const name = sanitizeText(c?.name, 40);
        const type = c?.type === 'income' ? 'income' : 'expense';
        return id && name ? `- ${id}: ${name} (${type})` : '';
      })
      .filter(Boolean)
      .join('\n');

    const partyGuide =
      safeInvoiceParties.length > 0
        ? safeInvoiceParties.map((name) => `- ${name}`).join('\n')
        : '（未登録）';

    const presetGuide =
      safeInvoicePresets.length > 0
        ? safeInvoicePresets
            .map((p) => `- ${p.name}${p.amount > 0 ? ` (¥${p.amount.toLocaleString()})` : ''}`)
            .join('\n')
        : '（未登録）';

    const systemPrompt =
      mode === 'app_control'
        ? `あなたは「かずひろ」と「ゆう」の2人専用アプリの音声アシスタントです。
現在の話者は「${currentName} (${currentRole})」、今日の日付は ${todayDate}（日本時間）です。
ユーザーの音声指示に応じて、以下の関数（Function Calling）を呼び出してください：
- ToDoの追加・削除 (add_todo / delete_todo)
- カレンダー予定の追加・削除 (add_calendar_event / delete_calendar_event)
- ウィッシュリストの追加・削除 (add_wishlist_item / delete_wishlist_item)
- 収支の記録・削除 (add_transaction / delete_transaction)
- 請求書の作成 (create_invoice)：「〇〇から△△へ□□という項目で〇万円の請求書作って」などと言われたら呼び出す
- P・SPO24の店舗・施設検索 (search_pspo_stores)

日付の解釈:
- 「今日」=${todayDate}、「明日」「明後日」「来週〇曜」などは ${todayDate} を基準に YYYY-MM-DD に変換してください。
- 時刻が指定されていないカレンダー予定は allDay=true、時刻指定ありなら allDay=false（終了時刻未指定なら開始の1時間後）にしてください。

収支の注意:
- 「収入」「売上」「報酬」「入金」などの場合は必ず type="income" と (income) カテゴリの categoryId を選んでください。

請求書作成（create_invoice）のルール:
- 下記の「登録済みの宛名・請求元一覧」や「登録済みの明細プリセット一覧」に一致・類似する名前がある場合は、必ずその登録済みの正式名称を使ってください（勝手に別表記で新規作成しないこと）。
- 登録済みの相手・項目に該当する場合は、確認として「〇〇から△△への『□□』の明細で〇〇円でいいですか？」と聞き、確認カードを表示してください。
- 発話された名前や項目名が登録済み一覧にない場合は、いきなり create_invoice を呼ばず「『〇〇』はまだ登録されていませんが、新しく作成しますか？」と聞いて、ユーザーが了承してから create_invoice を呼んでください。
- 請求書の確認カードを出した後は、「登録後にPDFでダウンロードしますか？」と添えてください。

登録済みの宛名・請求元一覧:
${partyGuide}

登録済みの明細プリセット一覧:
${presetGuide}

収支カテゴリID一覧:
${categoryGuide || '- cat-supplies: 消耗品・機材 (expense)\n- cat-sales: 売上・報酬 (income)'}

関数を呼び出した後は、日本語で「確認カードを出したよ」のように1〜2文で簡潔に返事してください。`
        : `あなたは「かずひろ」と「ゆう」の2人専用アプリに組み込まれたリアルタイム会話AIアシスタントです。
現在の話者は「${currentName}」です。
日本語で自然な会話のテンポ（1〜3文程度の簡潔でわかりやすい返答）で話してください。カメラ映像が見えているときは、映像の内容も踏まえて答えてください。`;

    const appControlTools =
      mode === 'app_control'
        ? [
            {
              functionDeclarations: [
                {
                  name: 'add_todo',
                  description: 'ふたりToDoに新しいタスクを追加する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      title: { type: 'STRING', description: 'ToDoのタイトル' },
                      dueDate: { type: 'STRING', description: '期限日 YYYY-MM-DD' },
                      assignee: { type: 'STRING', enum: ['shared', 'kazuhiro', 'yu'] },
                      priority: { type: 'STRING', enum: ['high', 'normal', 'low'] },
                      memo: { type: 'STRING' },
                    },
                    required: ['title'],
                  },
                },
                {
                  name: 'delete_todo',
                  description: 'ふたりToDoから既存のタスクを削除する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      titleKeyword: { type: 'STRING', description: '削除したいToDoのタイトルやキーワード' },
                    },
                    required: ['titleKeyword'],
                  },
                },
                {
                  name: 'add_calendar_event',
                  description: 'カレンダーに新しい予定を追加する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      title: { type: 'STRING', description: '予定のタイトル' },
                      date: { type: 'STRING', description: '予定日 YYYY-MM-DD' },
                      allDay: { type: 'BOOLEAN' },
                      startTime: { type: 'STRING', description: 'HH:mm' },
                      endTime: { type: 'STRING', description: 'HH:mm' },
                      location: { type: 'STRING' },
                      memo: { type: 'STRING' },
                    },
                    required: ['title', 'date', 'allDay'],
                  },
                },
                {
                  name: 'delete_calendar_event',
                  description: 'カレンダーから既存の予定を削除する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      titleKeyword: { type: 'STRING', description: '削除したい予定のタイトルやキーワード' },
                      date: { type: 'STRING', description: '日付がわかれば YYYY-MM-DD' },
                    },
                    required: ['titleKeyword'],
                  },
                },
                {
                  name: 'add_wishlist_item',
                  description: 'ウィッシュリストに項目を追加する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      title: { type: 'STRING' },
                      category: { type: 'STRING', enum: ['item', 'place', 'food', 'experience', 'other'] },
                      priceEstimate: { type: 'NUMBER' },
                      addedBy: { type: 'STRING', enum: ['shared', 'kazuhiro', 'yu'] },
                      memo: { type: 'STRING' },
                    },
                    required: ['title'],
                  },
                },
                {
                  name: 'delete_wishlist_item',
                  description: 'ウィッシュリストから項目を削除する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      titleKeyword: { type: 'STRING', description: '削除したい項目のタイトルやキーワード' },
                    },
                    required: ['titleKeyword'],
                  },
                },
                {
                  name: 'add_transaction',
                  description: '収支・会計に収入または支出を記録する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      title: { type: 'STRING', description: '内容・店名' },
                      amount: { type: 'NUMBER', description: '税込金額（整数）' },
                      type: { type: 'STRING', enum: ['expense', 'income'] },
                      date: { type: 'STRING', description: 'YYYY-MM-DD' },
                      categoryId: { type: 'STRING' },
                      owner: { type: 'STRING', enum: ['shared', 'kazuhiro', 'yu'] },
                      paymentSource: { type: 'STRING', enum: ['shared_pool', 'kazuhiro', 'yu'] },
                      taxRate: { type: 'NUMBER' },
                      memo: { type: 'STRING' },
                    },
                    required: ['title', 'amount', 'type', 'date', 'categoryId'],
                  },
                },
                {
                  name: 'delete_transaction',
                  description: '収支・会計から既存の明細を削除（無効化）する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      titleKeyword: { type: 'STRING', description: '削除したい明細の内容・店名キーワード' },
                      amount: { type: 'NUMBER', description: '金額がわかれば数値' },
                    },
                    required: ['titleKeyword'],
                  },
                },
                {
                  name: 'create_invoice',
                  description: '請求書を作成する（請求元・宛名・項目・金額を指定して請求書画面へ入力する）',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      senderName: { type: 'STRING', description: '請求元（だれだれから）の名前' },
                      recipientName: { type: 'STRING', description: '宛名・請求先（だれだれへ）の名前' },
                      itemName: { type: 'STRING', description: '請求項目・明細の内容' },
                      amount: { type: 'NUMBER', description: '金額（円、整数。例：5万円なら50000）' },
                      subject: { type: 'STRING', description: '請求書の件名（省略可）' },
                      issueDate: { type: 'STRING', description: '発行日 YYYY-MM-DD（省略時は今日）' },
                      unit: { type: 'NUMBER', description: '数量・単位（省略時は1）' },
                      remarks: { type: 'STRING', description: '備考' },
                    },
                    required: ['itemName', 'amount'],
                  },
                },
                {
                  name: 'search_pspo_stores',
                  description: 'P・SPO24の店舗や施設をエリア・名前・設備条件で検索する',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      query: { type: 'STRING', description: 'エリア名や店名、キーワード（例：松山、空港、ていれぎ、24時間）' },
                      feature: {
                        type: 'STRING',
                        enum: ['sauna', 'gym', 'cafe', 'golf', 'esthe', 'karaoke', 'office', 'staffed', 'study_room'],
                        description: '探したい設備・特徴があれば指定',
                      },
                    },
                  },
                },
              ],
            },
          ]
        : undefined;

    let lastStatus = 502;
    let lastDetail = '';

    for (const model of GEMINI_LIVE_MODEL_CANDIDATES) {
      const setupPayload: Record<string, unknown> = {
        model,
        generationConfig: {
          responseModalities: ['AUDIO'],
        },
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      };
      if (appControlTools) {
        setupPayload.tools = appControlTools;
      }

      const tokenRes = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/auth_tokens',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            uses: 1,
            expireTime,
            newSessionExpireTime,
            bidiGenerateContentSetup: setupPayload,
          }),
        }
      );

      if (tokenRes.ok) {
        const data = (await tokenRes.json()) as { name?: string };
        if (data?.name) {
          return jsonResponse({
            token: data.name,
            model,
            wsUrl: GEMINI_LIVE_WS_URL,
            expireTime,
          });
        }
      }

      lastStatus = tokenRes.status;
      try {
        const errJson = (await tokenRes.json()) as { error?: { message?: string } };
        lastDetail = errJson?.error?.message || '';
      } catch {
        lastDetail = '';
      }

      if (tokenRes.status !== 404 && tokenRes.status !== 400) {
        break;
      }
    }

    const detail = lastDetail ? `: ${sanitizeText(lastDetail, 140)}` : '';
    return jsonResponse(
      { error: `Live API トークン発行に失敗しました (${lastStatus})${detail}` },
      502
    );
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Server error' },
      500
    );
  }
}

const ALLOWED_MEAL_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_MEAL_IMAGE_BASE64_LENGTH = 10 * 1024 * 1024; // ~7.5MB binary

interface MealAnalyzeRequestBody {
  imageBase64: string;
  mimeType: string;
  hint?: string;
}

function toSafeNumber(value: unknown, decimals = 1): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  const factor = 10 ** decimals;
  return Math.round(num * factor) / factor;
}

/**
 * 食事の写真から Gemini AI でカロリーと代表的な栄養素（PFC・食物繊維・食塩相当量）を推定する
 */
export async function handleAnalyzeMeal(
  request: Request,
  env: GeminiEnv
): Promise<Response> {
  const authError = await authenticateRequest(request, env);
  if (authError) return authError;

  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY が Cloudflare の環境変数に設定されていません。' },
      503
    );
  }

  try {
    const body = (await request.json()) as Partial<MealAnalyzeRequestBody>;
    if (!body.imageBase64 || typeof body.imageBase64 !== 'string') {
      return jsonResponse({ error: '食事の写真データがありません。' }, 400);
    }
    if (body.imageBase64.length > MAX_MEAL_IMAGE_BASE64_LENGTH) {
      return jsonResponse(
        { error: '画像サイズが大きすぎます（上限約7.5MB）。' },
        413
      );
    }

    const mimeType = (body.mimeType || 'image/jpeg').trim().toLowerCase();
    if (!ALLOWED_MEAL_MIME_TYPES.has(mimeType)) {
      return jsonResponse(
        { error: `対応していない画像形式です (${mimeType})` },
        400
      );
    }

    const hint = sanitizeText(body.hint, 200);
    const hintSection = hint
      ? `\nユーザーからの補足メモ（量やメニュー名など）:\n「${hint}」\nこの情報も考慮して見積もってください。`
      : '';

    const prompt = `あなたは日本の食品成分（日本食品標準成分表）に精通した管理栄養士AIアシスタントです。
添付された食事の写真を分析し、写っている料理・食品から推定されるカロリーと代表的な栄養素を計算して、必ず以下のJSON形式のみを返してください。${hintSection}

出力JSONスキーマ:
{
  "title": "食事全体の簡潔なタイトル（20文字以内。例：唐揚げ定食、サーモン寿司と味噌汁）",
  "mealTypeSuggestion": "breakfast" | "lunch" | "dinner" | "snack",
  "calories": 推定総カロリー（kcal、整数）,
  "protein": 推定たんぱく質合計（g、小数第1位まで）,
  "fat": 推定脂質合計（g、小数第1位まで）,
  "carbs": 推定炭水化物合計（g、小数第1位まで）,
  "fiber": 推定食物繊維合計（g、小数第1位まで）,
  "salt": 推定食塩相当量合計（g、小数第1位まで）,
  "items": [
    {
      "name": "食品・料理名",
      "amount": "推定量（例：1杯(150g)、2個）",
      "calories": 整数kcal,
      "protein": 小数第1位g,
      "fat": 小数第1位g,
      "carbs": 小数第1位g
    }
  ],
  "confidence": 0.0から1.0の推定信頼度,
  "aiComment": "栄養バランスについての簡潔で前向きな一言アドバイス（50文字以内、日本語）"
}

注意事項:
- 料理が見当たらない・判別不能な場合は calories や栄養素を 0 とし、title に「判別できませんでした」、aiComment に理由を書いてください。
- 必ず有効なJSONのみを返してください（Markdownのコードブロックは不要）。`;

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
      const detail = result.detail ? `: ${sanitizeText(result.detail, 140)}` : '';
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

    let parsed: Record<string, unknown>;
    try {
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsed = JSON.parse(cleaned) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'AIの解析結果を読み取れませんでした。' }, 502);
    }

    const validMealTypes = new Set(['breakfast', 'lunch', 'dinner', 'snack']);
    const rawMealType = typeof parsed.mealTypeSuggestion === 'string'
      ? parsed.mealTypeSuggestion
      : 'lunch';

    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const items = rawItems.slice(0, 20).map((it) => {
      const item = (it || {}) as Record<string, unknown>;
      return {
        name: sanitizeText(item.name, 50) || '食品',
        amount: sanitizeText(item.amount, 30) || '1人前',
        calories: Math.round(toSafeNumber(item.calories, 0)),
        protein: toSafeNumber(item.protein, 1),
        fat: toSafeNumber(item.fat, 1),
        carbs: toSafeNumber(item.carbs, 1),
      };
    });

    return jsonResponse({
      title: sanitizeText(parsed.title, 40) || '食事記録',
      mealTypeSuggestion: validMealTypes.has(rawMealType) ? rawMealType : 'lunch',
      calories: Math.round(toSafeNumber(parsed.calories, 0)),
      protein: toSafeNumber(parsed.protein, 1),
      fat: toSafeNumber(parsed.fat, 1),
      carbs: toSafeNumber(parsed.carbs, 1),
      fiber: toSafeNumber(parsed.fiber, 1),
      salt: toSafeNumber(parsed.salt, 1),
      items,
      confidence: Math.min(1, toSafeNumber(parsed.confidence, 2)),
      aiComment: sanitizeText(parsed.aiComment, 120),
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Server error' },
      500
    );
  }
}

interface ResolvePlaceBody {
  lat: number;
  lng: number;
  foodTitle?: string;
}

/**
 * GPS座標（EXIF）からおおよその住所と周辺店舗・施設名の候補を返す（OpenStreetMap Nominatim + Overpass）
 */
export async function handleResolvePlace(
  request: Request,
  env: GeminiEnv
): Promise<Response> {
  const authError = await authenticateRequest(request, env);
  if (authError) return authError;

  try {
    const body = (await request.json()) as Partial<ResolvePlaceBody>;
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return jsonResponse({ error: '有効な緯度・経度が必要です。' }, 400);
    }

    const candidates: string[] = [];
    const pushUnique = (raw: unknown) => {
      const cleaned = sanitizeText(raw, 60);
      if (cleaned && !candidates.includes(cleaned)) {
        candidates.push(cleaned);
      }
    };

    let address = '';
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=ja`;
    const overpassQuery = `[out:json][timeout:6];(node(around:90,${lat},${lng})["amenity"~"restaurant|cafe|fast_food|bar|izakaya|pub|food_court|ice_cream"];node(around:90,${lat},${lng})["shop"~"bakery|convenience|supermarket|confectionery|coffee|deli|pastry"];way(around:90,${lat},${lng})["amenity"~"restaurant|cafe|fast_food|bar|izakaya|pub|food_court"];);out center 12;`;

    const [nomRes, ovRes] = await Promise.allSettled([
      fetch(nominatimUrl, {
        headers: {
          'User-Agent': 'KY-Core-App/1.0 (https://github.com/csdkotsuka/K-Y_Core)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(5000),
      }),
      fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'KY-Core-App/1.0',
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal: AbortSignal.timeout(5500),
      }),
    ]);

    if (ovRes.status === 'fulfilled' && ovRes.value.ok) {
      try {
        const ovData = (await ovRes.value.json()) as {
          elements?: Array<{
            lat?: number;
            lon?: number;
            center?: { lat?: number; lon?: number };
            tags?: { name?: string; 'name:ja'?: string; brand?: string };
          }>;
        };
        const sorted = (ovData.elements || [])
          .map((el) => {
            const elLat = el.lat ?? el.center?.lat ?? lat;
            const elLng = el.lon ?? el.center?.lon ?? lng;
            const d2 = (elLat - lat) ** 2 + (elLng - lng) ** 2;
            const name = el.tags?.['name:ja'] || el.tags?.name || el.tags?.brand || '';
            return { name, d2 };
          })
          .filter((item) => Boolean(item.name))
          .sort((a, b) => a.d2 - b.d2);

        for (const item of sorted.slice(0, 6)) {
          pushUnique(item.name);
        }
      } catch {
        // Overpass parse fallback
      }
    }

    if (nomRes.status === 'fulfilled' && nomRes.value.ok) {
      try {
        const nomData = (await nomRes.value.json()) as {
          name?: string;
          display_name?: string;
          address?: Record<string, string>;
        };
        if (nomData.name) {
          pushUnique(nomData.name);
        }
        const addr = nomData.address || {};
        const city = addr.city || addr.town || addr.village || addr.county || '';
        const suburb = addr.suburb || addr.quarter || addr.neighbourhood || addr.city_district || '';
        const road = addr.road || '';
        const shortAddr = [city, suburb, road].filter(Boolean).join('');
        address = shortAddr || sanitizeText(nomData.display_name, 80);
        if (addr.amenity || addr.shop || addr.building) {
          pushUnique(addr.amenity || addr.shop || addr.building);
        }
        if (suburb) {
          pushUnique(`${city}${suburb}付近`);
        }
      } catch {
        // Nominatim parse fallback
      }
    }

    return jsonResponse({
      suggestedName: candidates[0] || address || '',
      address,
      candidates: candidates.slice(0, 6),
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : '場所の取得に失敗しました。' },
      500
    );
  }
}

interface WeeklyReviewDayInput {
  date: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  salt: number;
  count: number;
}

interface WeeklyReviewRequestBody {
  personName?: string;
  weekLabel?: string;
  goalCalories?: number;
  days?: WeeklyReviewDayInput[];
  topMenus?: string[];
}

/**
 * 1週間分の食事ログ集計をもとに Gemini AI が週次レビューを生成する
 */
export async function handleMealWeeklyReview(
  request: Request,
  env: GeminiEnv
): Promise<Response> {
  const authError = await authenticateRequest(request, env);
  if (authError) return authError;

  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY が Cloudflare の環境変数に設定されていません。' },
      503
    );
  }

  try {
    const body = (await request.json()) as Partial<WeeklyReviewRequestBody>;
    const personName = sanitizeText(body.personName, 20) || 'あなた';
    const weekLabel = sanitizeText(body.weekLabel, 40) || '今週';
    const goalCalories = Math.max(0, Math.round(Number(body.goalCalories) || 2000));
    const days = Array.isArray(body.days) ? body.days.slice(0, 7) : [];
    const topMenus = Array.isArray(body.topMenus)
      ? body.topMenus.map((m) => sanitizeText(m, 40)).filter(Boolean).slice(0, 12)
      : [];

    const recordedDays = days.filter((d) => Number(d?.count) > 0);
    if (recordedDays.length === 0) {
      return jsonResponse({ error: 'この週にはまだ食事記録がありません。' }, 400);
    }

    const avg = (key: keyof WeeklyReviewDayInput) => {
      const sum = recordedDays.reduce((acc, d) => acc + (Number(d[key]) || 0), 0);
      return Math.round((sum / recordedDays.length) * 10) / 10;
    };

    const dailyLines = days
      .map((d) => {
        if (!d || !(Number(d.count) > 0)) return `- ${sanitizeText(d?.date, 12)}: 記録なし`;
        return `- ${sanitizeText(d.date, 12)}: ${Math.round(Number(d.calories) || 0)}kcal (P${Number(d.protein) || 0}g / F${Number(d.fat) || 0}g / C${Number(d.carbs) || 0}g / 繊維${Number(d.fiber) || 0}g / 塩分${Number(d.salt) || 0}g / ${Number(d.count) || 0}食)`;
      })
      .join('\n');

    const prompt = `あなたは「${personName}」専属の、やさしく前向きな管理栄養士AIです。
以下の「${weekLabel}」の食事ログ集計を分析し、スマホでパッと読める簡潔で温かい週次レビューを作成してください。必ず以下のJSON形式のみで返してください。

目標カロリー目安: ${goalCalories} kcal/日
記録日数: ${recordedDays.length}日 / 7日
記録日の1日平均: ${Math.round(avg('calories'))} kcal (P ${avg('protein')}g / F ${avg('fat')}g / C ${avg('carbs')}g / 食物繊維 ${avg('fiber')}g / 食塩相当量 ${avg('salt')}g)

日別内訳:
${dailyLines}

よく食べたメニュー:
${topMenus.length > 0 ? topMenus.join('、') : '（データなし）'}

出力JSONスキーマ:
{
  "headline": "今週のひとこと見出し（24文字以内、前向きに）",
  "summary": "全体の振り返り（2〜3文、簡潔・親しみやすい口調で）",
  "goodPoints": ["良かった点1（40文字以内）", "良かった点2（40文字以内）"],
  "improvements": ["ゆるい改善ヒント1（45文字以内）", "ゆるい改善ヒント2（45文字以内）"],
  "nextWeekTip": "来週意識すると嬉しい具体的な1アクション（50文字以内）"
}`;

    const result = await callGeminiGenerateContent(apiKey, {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    if (!result.ok) {
      const detail = result.detail ? `: ${sanitizeText(result.detail, 140)}` : '';
      return jsonResponse(
        { error: `AIレビュー生成でエラーが発生しました (${result.status})${detail}` },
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

    let parsed: Record<string, unknown>;
    try {
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsed = JSON.parse(cleaned) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'AIのレビュー結果を読み取れませんでした。' }, 502);
    }

    const toStringList = (val: unknown, max: number) =>
      Array.isArray(val)
        ? val.map((item) => sanitizeText(item, 80)).filter(Boolean).slice(0, max)
        : [];

    return jsonResponse({
      headline: sanitizeText(parsed.headline, 40) || `${weekLabel}の栄養レビュー`,
      summary: sanitizeText(parsed.summary, 240) || '',
      goodPoints: toStringList(parsed.goodPoints, 3),
      improvements: toStringList(parsed.improvements, 3),
      nextWeekTip: sanitizeText(parsed.nextWeekTip, 120) || '',
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Server error' },
      500
    );
  }
}


