import { parseServiceAccount, verifyFirebaseIdToken, type PasskeyEnv } from './passkey';

export interface InvoiceDriveEnv extends PasskeyEnv {
  GDRIVE_INVOICE_WEBHOOK_URL?: string;
  GDRIVE_INVOICE_WEBHOOK_SECRET?: string;
  GDRIVE_INVOICE_FOLDER_ID?: string;
}

const DEFAULT_INVOICE_DRIVE_FOLDER_ID = '1ArPvPunB6ZlYbXsfK5CINCVQXGU8iYEU';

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

export async function handleInvoiceDriveUpload(
  request: Request,
  env: InvoiceDriveEnv
): Promise<Response> {
  try {
    const sa = parseServiceAccount(env);
    await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : '認証が必要です。' },
      401
    );
  }

  const webhookUrl = env.GDRIVE_INVOICE_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return json(
      {
        error: 'GDRIVE_INVOICE_WEBHOOK_URL が Cloudflare の環境変数に設定されていません。',
        notConfigured: true,
      },
      503
    );
  }

  try {
    const body = (await request.json()) as {
      filename?: string;
      pdfBase64?: string;
      folderId?: string;
    };

    const filename = (body.filename || '請求書.pdf').trim();
    const pdfBase64 = (body.pdfBase64 || '').trim();
    if (!pdfBase64) {
      return json({ error: 'PDFデータが空です。' }, 400);
    }

    const folderId =
      (body.folderId || '').trim() ||
      env.GDRIVE_INVOICE_FOLDER_ID?.trim() ||
      DEFAULT_INVOICE_DRIVE_FOLDER_ID;

    const gasRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: env.GDRIVE_INVOICE_WEBHOOK_SECRET || '',
        folderId,
        filename,
        mimeType: 'application/pdf',
        base64: pdfBase64,
      }),
    });

    const text = await gasRes.text();
    let parsed: {
      ok?: boolean;
      fileId?: string;
      name?: string;
      webViewLink?: string;
      error?: string;
    } = {};
    try {
      parsed = JSON.parse(text) as typeof parsed;
    } catch {
      const isLoginRedirect =
        gasRes.url.includes('accounts.google.com') ||
        text.includes('ServiceLogin') ||
        text.includes('accounts.google.com');
      if (isLoginRedirect) {
        return json(
          {
            error:
              'GASがGoogleログインを要求しています。GASのデプロイ設定で「アクセスできるユーザー」を「全員」にして再デプロイしてください。',
          },
          502
        );
      }
      const snippet = text
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);
      return json(
        {
          error: `GAS からの応答解析に失敗しました (${gasRes.status})${snippet ? `: ${snippet}` : ''}`,
        },
        502
      );
    }

    if (!gasRes.ok || !parsed.ok) {
      return json(
        { error: parsed.error || `Googleドライブ保存に失敗しました (${gasRes.status})` },
        502
      );
    }

    return json({
      ok: true,
      fileId: parsed.fileId,
      name: parsed.name,
      webViewLink: parsed.webViewLink,
    });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Googleドライブ保存エラー' },
      500
    );
  }
}
