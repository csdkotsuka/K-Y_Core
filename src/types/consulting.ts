export type ConsultingTab = 'coaching' | 'product' | 'bizcheck' | 'flowcheck' | 'reels' | 'guide';

export type MindsetLevel = 'C' | 'B' | 'A';

export interface ConsultingLogItem {
  id: string;
  date: string; // YYYY-MM-DD
  type: string;
  text: string;
  createdAt: number;
}

export interface ConsultingCoachingState {
  cycleIndex: number;
  fieldCommitment: string;
  mindsetLevel: MindsetLevel;
  mindsetBlock: string;
  simGoal: number;
  simLowPrice: number;
  simHighPrice: number;
  logs: ConsultingLogItem[];
}

export interface ConsultingProductState {
  strengthPast: string;
  strengthNow: string;
  strengthOther: string;
  targetWho: string;
  painSurface: string;
  painDeep: string;
  targetSentence: string;
  before: string;
  after: string;
  benefit: string;
  frontProduct: string;
  backProduct: string;
  marketMyth: string;
  contrarian: string;
  whyYou: string;
}

export interface BizCheckEntry {
  checked: boolean;
  answer: string;
  nextAction: string;
}

export interface FlowCheckEntry {
  checked: boolean;
  memo: string;
  action: string;
}

export interface ReelItemEntry {
  adopted: boolean;
  posted: boolean;
  title: string;
  hook: string;
  cta: string;
}

export interface ConsultingReelsState {
  target: string;
  product: string;
  pain: string;
  future: string;
  myth: string;
  exp: string;
  cta: string;
  items: Record<number, ReelItemEntry>;
}

export interface ConsultingStudioState {
  coaching: ConsultingCoachingState;
  product: ConsultingProductState;
  bizCheck: Record<number, BizCheckEntry>;
  flowCheck: Record<number, FlowCheckEntry>;
  reels: ConsultingReelsState;
  updatedAt: number;
  updatedBy?: string;
}
