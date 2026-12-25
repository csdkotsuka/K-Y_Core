import { auth } from './firebase';
import type {
  MealAnalysisResult,
  PlaceResolveResult,
  WeeklyReviewResult,
} from '../types/meal';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('この機能を利用するにはログインが必要です。');
  }
  const idToken = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export async function analyzeMealWithAi(params: {
  imageBase64: string;
  mimeType: string;
  hint?: string;
}): Promise<MealAnalysisResult> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/analyze-meal', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const errData = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errData?.error || `AI解析エラー (${response.status})`);
  }

  return (await response.json()) as MealAnalysisResult;
}

export async function resolvePlaceFromGps(params: {
  lat: number;
  lng: number;
  foodTitle?: string;
}): Promise<PlaceResolveResult> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/resolve-place', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const errData = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errData?.error || `場所の取得エラー (${response.status})`);
  }

  return (await response.json()) as PlaceResolveResult;
}

export async function fetchWeeklyMealReview(params: {
  personName: string;
  weekLabel: string;
  goalCalories: number;
  days: Array<{
    date: string;
    calories: number;
    protein: number;
    fat: number;
    carbs: number;
    fiber: number;
    salt: number;
    count: number;
  }>;
  topMenus: string[];
}): Promise<WeeklyReviewResult> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/meal-weekly-review', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const errData = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errData?.error || `週次AIレビューエラー (${response.status})`);
  }

  return (await response.json()) as WeeklyReviewResult;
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
