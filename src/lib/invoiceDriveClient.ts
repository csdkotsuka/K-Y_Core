import type { User } from 'firebase/auth';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('PDFデータの変換に失敗しました。'));
    reader.readAsDataURL(blob);
  });
}

export interface InvoiceDriveUploadResult {
  uploaded: boolean;
  notConfigured?: boolean;
  fileId?: string;
  webViewLink?: string;
  error?: string;
}

/**
 * 請求書PDFを Cloudflare Worker → GAS 経由で指定の Google ドライブフォルダへ保存する
 */
export async function uploadInvoicePdfToDrive(
  user: User,
  filename: string,
  blob: Blob
): Promise<InvoiceDriveUploadResult> {
  try {
    const idToken = await user.getIdToken();
    const pdfBase64 = await blobToBase64(blob);
    const res = await fetch('/api/invoice/upload-drive', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ filename, pdfBase64 }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      notConfigured?: boolean;
      fileId?: string;
      webViewLink?: string;
      error?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        uploaded: false,
        notConfigured: Boolean(data.notConfigured || res.status === 503),
        error: data.error || `HTTP ${res.status}`,
      };
    }

    return {
      uploaded: true,
      fileId: data.fileId,
      webViewLink: data.webViewLink,
    };
  } catch (err) {
    return {
      uploaded: false,
      error: err instanceof Error ? err.message : 'Googleドライブ保存に失敗しました',
    };
  }
}
