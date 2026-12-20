export interface MessageAttachment {
  url: string;
  storagePath: string;
  name: string;
  mimeType: string;
  size: number;
  isImage: boolean;
}

export interface MessageLocation {
  lat: number;
  lng: number;
  accuracy?: number;
  mapUrl: string;
}

export interface ChatMessage {
  id: string;
  text: string;
  senderUid: string;
  senderEmail: string;
  senderName: string;
  attachment?: MessageAttachment;
  gifUrl?: string;
  location?: MessageLocation;
  expiresAt?: number;
  readBy?: string[];
  reactions?: Record<string, string[]>;
  createdAt: number;
}

export interface MessageNotificationSettings {
  enabled: boolean;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  fcmTokens?: string[];
  updatedAt: number;
}
