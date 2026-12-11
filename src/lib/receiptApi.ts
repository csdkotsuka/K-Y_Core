import type { CategoryConfig, ReceiptScanResult, TaxRateConfig } from '../types/accounting';

export async function scanReceiptWithAi(params: {
  imageBase64: string;
  mimeType: string;
  categories: CategoryConfig[];
  taxRates: TaxRateConfig[];
}): Promise<ReceiptScanResult> {
  const response = await fetch('/api/scan-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(errText || `AI解析エラー (${response.status})`);
  }

  return (await response.json()) as ReceiptScanResult;
}

export function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      const base64 = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
      resolve({
        base64,
        mimeType: file.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    reader.readAsDataURL(file);
  });
}
