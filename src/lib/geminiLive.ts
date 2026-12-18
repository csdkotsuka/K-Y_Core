import { auth } from './firebase';

/**
 * 将来の Gemini Live API（Multimodal Live API / リアルタイム双方向音声・映像会話）
 * 連携用の切り替えフラグと接続口プレースホルダー。
 *
 * 現時点では既存の REST API (/api/gemini-assistant, /api/gemini-media-analyze) を使用し、
 * Live API 対応時は `.env` で VITE_ENABLE_GEMINI_LIVE=true を有効化して切り替える。
 */
export const GEMINI_LIVE_CONFIG = {
  /** 機能フラグ: true にするとリアルタイム会話UIの導線を有効化できる */
  enabled: import.meta.env.VITE_ENABLE_GEMINI_LIVE === 'true',
  /** Workers 側で短命の Ephemeral Token を発行する将来のエンドポイント */
  tokenEndpoint:
    import.meta.env.VITE_GEMINI_LIVE_TOKEN_ENDPOINT || '/api/gemini-live-token',
  /** Gemini Multimodal Live API WebSocket エンドポイント */
  wsEndpoint:
    'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent',
  /** Live API 対応モデル（例: gemini-2.5-flash-native-audio-preview） */
  model:
    import.meta.env.VITE_GEMINI_LIVE_MODEL ||
    'models/gemini-2.5-flash-native-audio-preview-12-2025',
} as const;

export type GeminiLiveConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'closed';

export interface GeminiLiveCallbacks {
  onStateChange?: (state: GeminiLiveConnectionState) => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onAudioOutput?: (pcmBase64: string) => void;
  onError?: (error: Error) => void;
}

/**
 * Gemini Live API クライアントの接続口（プレースホルダー）
 *
 * セキュリティ原則:
 * - APIキー本体（GEMINI_API_KEY）は絶対にフロントエンドへ渡さない。
 * - connect() 時に必ず Firebase ID Token で認証した上で `/api/gemini-live-token` から
 *   短命の Ephemeral Token を取得し、`access_token` として WebSocket 接続する。
 */
export class GeminiLiveSession {
  private callbacks: GeminiLiveCallbacks;
  private state: GeminiLiveConnectionState = 'idle';

  constructor(callbacks: GeminiLiveCallbacks = {}) {
    this.callbacks = callbacks;
  }

  getState(): GeminiLiveConnectionState {
    return this.state;
  }

  async connect(): Promise<void> {
    if (!GEMINI_LIVE_CONFIG.enabled) {
      throw new Error(
        'Gemini Live API は現在無効です（VITE_ENABLE_GEMINI_LIVE=true で有効化予定）。'
      );
    }

    const currentUser = auth?.currentUser;
    if (!currentUser) {
      throw new Error('リアルタイム会話を利用するにはログインが必要です。');
    }

    // TODO(gemini-live):
    // 1. const idToken = await currentUser.getIdToken();
    // 2. const tokenRes = await fetch(GEMINI_LIVE_CONFIG.tokenEndpoint, {
    //      method: 'POST',
    //      headers: { Authorization: `Bearer ${idToken}` },
    //    });
    // 3. const { ephemeralToken } = await tokenRes.json();
    // 4. WebSocket(`${GEMINI_LIVE_CONFIG.wsEndpoint}?access_token=${ephemeralToken}`) を開く
    // 5. AudioWorklet (16kHz PCM) と映像フレーム (JPEG) を双方向ストリーミングする
    this.state = 'error';
    this.callbacks.onStateChange?.('error');
    throw new Error('Gemini Live API のリアルタイム接続は次期アップデートで実装予定です。');
  }

  sendAudioChunk(_pcm16Base64: string): void {
    // TODO(gemini-live): realtimeInput.mediaChunks へ音声チャンクを送信
  }

  sendVideoFrame(_jpegBase64: string): void {
    // TODO(gemini-live): realtimeInput.mediaChunks へカメラ映像フレームを送信
  }

  disconnect(): void {
    this.state = 'closed';
    this.callbacks.onStateChange?.('closed');
  }
}
