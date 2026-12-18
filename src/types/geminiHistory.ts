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
  startedAt: number;
  endedAt: number;
}
