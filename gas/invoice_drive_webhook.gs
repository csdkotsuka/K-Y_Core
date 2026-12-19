/**
 * かずひろ＆ゆうアプリ：請求書PDFをGoogleドライブへ保存する Google Apps Script
 *
 * 【セットアップ手順】
 * 1. https://script.google.com/ で「新しいプロジェクト」を作成し、このコードを貼り付ける
 * 2. WEBHOOK_SECRET を任意の合言葉（例: ky-core-secret-2026）に変更する（空のままでも可）
 * 3. 右上「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」
 *    - 実行ユーザー: 自分
 *    - アクセスできるユーザー: 全員
 * 4. 発行された「ウェブアプリ URL」を Cloudflare Workers の環境変数
 *    `GDRIVE_INVOICE_WEBHOOK_URL` に設定する（合言葉を使った場合は `GDRIVE_INVOICE_WEBHOOK_SECRET` も設定）
 */

const DEFAULT_FOLDER_ID = '1ArPvPunB6ZlYbXsfK5CINCVQXGU8iYEU';
const WEBHOOK_SECRET = ''; // 任意：Cloudflare 側の GDRIVE_INVOICE_WEBHOOK_SECRET と揃える

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');

    if (WEBHOOK_SECRET && body.secret !== WEBHOOK_SECRET) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Unauthorized' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const folderId = String(body.folderId || DEFAULT_FOLDER_ID).trim();
    const filename = String(body.filename || '請求書.pdf').trim();
    const mimeType = String(body.mimeType || 'application/pdf').trim();
    const base64 = String(body.base64 || '').trim();

    if (!base64) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'base64 is required' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const bytes = Utilities.base64Decode(base64);
    const blob = Utilities.newBlob(bytes, mimeType, filename);
    const folder = DriveApp.getFolderById(folderId);
    const file = folder.createFile(blob);

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        fileId: file.getId(),
        name: file.getName(),
        webViewLink: file.getUrl(),
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({
        ok: false,
        error: err && err.message ? err.message : String(err),
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
