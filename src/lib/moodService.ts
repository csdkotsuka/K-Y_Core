import { doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import type { UserAvatarRole } from './userProfileService';

export type MoodId =
  | 'genki'
  | 'happy'
  | 'sleepy'
  | 'miss_you'
  | 'attention'
  | 'lonely'
  | 'hug'
  | 'yoshiyoshi'
  | 'tonton'
  | 'chu'
  | 'fight'
  | 'good_job'
  | 'hungry'
  | 'moving'
  | 'focused';

export interface MoodOption {
  id: MoodId;
  emoji: string;
  label: string;
  bgClass: string;
  textClass: string;
  ringClass: string;
}

export const MOOD_OPTIONS: MoodOption[] = [
  // 1行目：調子・テンション
  {
    id: 'genki',
    emoji: '😊',
    label: '元気！',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    ringClass: 'ring-amber-300',
  },
  {
    id: 'happy',
    emoji: '✨',
    label: 'ご機嫌',
    bgClass: 'bg-yellow-50',
    textClass: 'text-yellow-800',
    ringClass: 'ring-yellow-300',
  },
  {
    id: 'sleepy',
    emoji: '🥱',
    label: '眠い',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    ringClass: 'ring-indigo-300',
  },
  // 2行目：甘え・寂しい・気持ち
  {
    id: 'miss_you',
    emoji: '🫶',
    label: '会いたい',
    bgClass: 'bg-pink-50',
    textClass: 'text-pink-800',
    ringClass: 'ring-pink-300',
  },
  {
    id: 'attention',
    emoji: '🥺',
    label: '構ってほしい',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    ringClass: 'ring-rose-300',
  },
  {
    id: 'lonely',
    emoji: '😢',
    label: '寂しい',
    bgClass: 'bg-violet-50',
    textClass: 'text-violet-800',
    ringClass: 'ring-violet-300',
  },
  // 3行目：癒やし・スキンシップ
  {
    id: 'hug',
    emoji: '🫂',
    label: 'ハグ',
    bgClass: 'bg-pink-50',
    textClass: 'text-pink-800',
    ringClass: 'ring-pink-300',
  },
  {
    id: 'yoshiyoshi',
    emoji: '🤗',
    label: 'よしよし',
    bgClass: 'bg-teal-50',
    textClass: 'text-teal-800',
    ringClass: 'ring-teal-300',
  },
  {
    id: 'tonton',
    emoji: '🌙',
    label: 'トントン',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    ringClass: 'ring-indigo-300',
  },
  // 4行目：愛情・応援
  {
    id: 'chu',
    emoji: '😘',
    label: 'チュ',
    bgClass: 'bg-fuchsia-50',
    textClass: 'text-fuchsia-800',
    ringClass: 'ring-fuchsia-300',
  },
  {
    id: 'fight',
    emoji: '💪',
    label: 'Fight!',
    bgClass: 'bg-orange-50',
    textClass: 'text-orange-800',
    ringClass: 'ring-orange-300',
  },
  {
    id: 'good_job',
    emoji: '👏',
    label: '頑張ったね',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    ringClass: 'ring-emerald-300',
  },
  // 5行目：日常・ステータス
  {
    id: 'hungry',
    emoji: '🍚',
    label: 'お腹すいた',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    ringClass: 'ring-amber-300',
  },
  {
    id: 'moving',
    emoji: '🚗',
    label: '移動中',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    ringClass: 'ring-sky-300',
  },
  {
    id: 'focused',
    emoji: '💻',
    label: '集中してる',
    bgClass: 'bg-cyan-50',
    textClass: 'text-cyan-800',
    ringClass: 'ring-cyan-300',
  },
];

export interface MoodEntry {
  role: UserAvatarRole;
  moodId: MoodId;
  updatedAt: number;
}

export interface MoodStatusState {
  current: Partial<Record<UserAvatarRole, MoodEntry>>;
  history: MoodEntry[];
}

export const MOOD_ACTIVE_WINDOW_MS = 12 * 60 * 60 * 1000; // 12時間で自動リセット扱い
export const MAX_MOOD_HISTORY = 50;

const MOOD_DOC_PATH = ['settings', 'moodStatus'] as const;
const LOCAL_STORAGE_KEY = 'ky_core_mood_status_v1';

export function getMoodOption(moodId?: MoodId | null): MoodOption | undefined {
  if (!moodId) return undefined;
  return MOOD_OPTIONS.find((m) => m.id === moodId);
}

export function getMoodImagePath(role: UserAvatarRole, moodId: MoodId): string {
  return `/moods/${role}/${moodId}.png`;
}

export function isMoodEntryActive(entry?: MoodEntry | null): entry is MoodEntry {
  if (!entry || !getMoodOption(entry.moodId)) return false;
  return Date.now() - entry.updatedAt <= MOOD_ACTIVE_WINDOW_MS;
}

export function formatMoodRelativeTime(ts: number): string {
  const diffMs = Math.max(0, Date.now() - ts);
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'たった今';
  if (diffMin < 60) return `${diffMin}分前`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}時間前`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}日前`;
}

export function createEmptyMoodState(): MoodStatusState {
  return { current: {}, history: [] };
}

function normalizeMoodState(raw: unknown): MoodStatusState {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<MoodStatusState>) : {};
  const rawCurrent = obj.current && typeof obj.current === 'object' ? obj.current : {};
  const current: Partial<Record<UserAvatarRole, MoodEntry>> = {};

  for (const role of ['kazuhiro', 'yu'] as const) {
    const entry = rawCurrent[role];
    if (
      entry &&
      typeof entry === 'object' &&
      (entry.role === 'kazuhiro' || entry.role === 'yu') &&
      getMoodOption(entry.moodId) &&
      typeof entry.updatedAt === 'number'
    ) {
      current[role] = {
        role,
        moodId: entry.moodId,
        updatedAt: entry.updatedAt,
      };
    }
  }

  const history: MoodEntry[] = Array.isArray(obj.history)
    ? obj.history
        .filter(
          (item): item is MoodEntry =>
            Boolean(item) &&
            (item.role === 'kazuhiro' || item.role === 'yu') &&
            Boolean(getMoodOption(item.moodId)) &&
            typeof item.updatedAt === 'number'
        )
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MAX_MOOD_HISTORY)
    : [];

  return { current, history };
}

export function loadLocalMoodStatus(): MoodStatusState {
  if (typeof window === 'undefined') return createEmptyMoodState();
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createEmptyMoodState();
    return normalizeMoodState(JSON.parse(raw));
  } catch {
    return createEmptyMoodState();
  }
}

export function saveLocalMoodStatus(state: MoodStatusState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function subscribeMoodStatus(
  onUpdate: (state: MoodStatusState) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onUpdate(loadLocalMoodStatus());
    return () => undefined;
  }

  return onSnapshot(
    doc(db, MOOD_DOC_PATH[0], MOOD_DOC_PATH[1]),
    (snap) => {
      if (!snap.exists()) {
        const empty = createEmptyMoodState();
        saveLocalMoodStatus(empty);
        onUpdate(empty);
        return;
      }
      const next = normalizeMoodState(snap.data());
      saveLocalMoodStatus(next);
      onUpdate(next);
    },
    () => {
      // 読み取り失敗時はローカルキャッシュを使う
      onUpdate(loadLocalMoodStatus());
    }
  );
}

export async function saveMoodStatusState(state: MoodStatusState): Promise<void> {
  const normalized = normalizeMoodState(state);
  saveLocalMoodStatus(normalized);
  if (!isFirebaseConfigured || !db) return;
  await setDoc(doc(db, MOOD_DOC_PATH[0], MOOD_DOC_PATH[1]), normalized);
}
