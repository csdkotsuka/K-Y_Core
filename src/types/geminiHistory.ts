export interface GeminiLiveTurn {
  id: string;
  role: 'user' | 'gemini';
  text: string;
  createdAt: number;
}

export interface GeminiLiveHistorySession {
  id: string;
  title: string;
  speakerRole: 'kazuhiro' | 'yu';
  speakerName: string;
  turns: GeminiLiveTurn[];
  snapshots?: string[];
  startedAt: number;
  endedAt: number;
}
