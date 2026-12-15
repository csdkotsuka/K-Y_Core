import { doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { createEmptyConsultingState } from './consultingData';
import { db, isFirebaseConfigured } from './firebase';
import type { ConsultingStudioState } from '../types/consulting';

const CONSULTING_COLLECTION = 'consulting';
const CONSULTING_DOC_ID = 'studio';

function normalizeState(raw: Partial<ConsultingStudioState> | undefined): ConsultingStudioState {
  const base = createEmptyConsultingState();
  if (!raw) return base;
  return {
    coaching: {
      ...base.coaching,
      ...(raw.coaching || {}),
      logs: Array.isArray(raw.coaching?.logs) ? raw.coaching.logs : [],
    },
    product: {
      ...base.product,
      ...(raw.product || {}),
    },
    bizCheck: raw.bizCheck || {},
    flowCheck: raw.flowCheck || {},
    reels: {
      ...base.reels,
      ...(raw.reels || {}),
      items: raw.reels?.items || {},
    },
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
    ...(raw.updatedBy ? { updatedBy: raw.updatedBy } : {}),
  };
}

export function subscribeConsultingState(
  onUpdate: (state: ConsultingStudioState) => void,
  onError?: (error: Error) => void
): Unsubscribe | null {
  if (!isFirebaseConfigured || !db) {
    return null;
  }
  const ref = doc(db, CONSULTING_COLLECTION, CONSULTING_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(createEmptyConsultingState());
        return;
      }
      onUpdate(normalizeState(snap.data() as Partial<ConsultingStudioState>));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveConsultingState(
  state: ConsultingStudioState,
  updatedBy?: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const payload: ConsultingStudioState = {
    ...state,
    updatedAt: Date.now(),
    ...(updatedBy ? { updatedBy } : {}),
  };
  await setDoc(doc(db, CONSULTING_COLLECTION, CONSULTING_DOC_ID), payload);
}
