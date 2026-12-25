export type MealPerson = 'kazuhiro' | 'yu';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealFoodItem {
  name: string;
  amount: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface MealLogRecord {
  id: string;
  date: string; // YYYY-MM-DD (JST)
  person: MealPerson;
  mealType: MealType;
  title: string;
  calories: number; // kcal
  protein: number; // g
  fat: number; // g
  carbs: number; // g
  fiber?: number; // g
  salt?: number; // g
  items: MealFoodItem[];
  photoUrl?: string;
  photoPath?: string;
  aiComment?: string;
  aiConfidence?: number;
  memo?: string;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface MealAnalysisResult {
  title: string;
  mealTypeSuggestion: MealType;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  salt: number;
  items: MealFoodItem[];
  confidence: number;
  aiComment: string;
}

export interface DailyNutritionTotals {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  salt: number;
  count: number;
}

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: '朝食',
  lunch: '昼食',
  dinner: '夕食',
  snack: '間食',
};

export const MEAL_PERSON_LABELS: Record<MealPerson, string> = {
  kazuhiro: 'かずひろ',
  yu: 'ゆう',
};

export const DEFAULT_DAILY_GOALS: Record<
  MealPerson,
  { calories: number; protein: number; fat: number; carbs: number }
> = {
  kazuhiro: { calories: 2200, protein: 110, fat: 65, carbs: 290 },
  yu: { calories: 1700, protein: 80, fat: 50, carbs: 225 },
};
