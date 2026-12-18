export interface GeminiLiveLocation {
  lat: number;
  lng: number;
  areaLabel?: string; // 例: "愛媛県松山市"
}

export interface GeminiLiveTurn {
  id: string;
  role: 'user' | 'gemini' | 'snapshot';
  text: string;
  imageUrl?: string;
  location?: GeminiLiveLocation;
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
