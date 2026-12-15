export interface PhotoItem {
  id: string;
  url: string;
  storagePath: string;
  caption?: string;
  takenDate: string; // YYYY-MM-DD
  takenAt?: number; // 撮影日時 (ms)
  eventUid?: string;
  eventTitle?: string;
  eventDate?: string;
  uploadedBy: string;
  expiresAt?: number;
  createdAt: number;
}
