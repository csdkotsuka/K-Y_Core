import { auth } from './firebase';
import type { MealAnalysisResult } from '../types/meal';

export async function analyzeMealWithAi(params: {
  imageBase64: string;
  mimeType: string;
  hint?: string;
}): Promise<MealAnalysisResult> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('AI解析を利用するにはログインが必要です。');
  }
  const idToken = await currentUser.getIdToken();

  const response = await fetch('/api/analyze-meal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const errData = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errData?.error || `AI解析エラー (${response.status})`);
  }

  return (await response.json()) as MealAnalysisResult;
}

export function blobToBase64(blob: Blob): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      const base64 = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
      resolve({
        base64,
        mimeType: blob.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    reader.readAsDataURL(blob);
  });
}
