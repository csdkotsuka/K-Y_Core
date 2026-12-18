import { auth } from './firebase';

export const GEMINI_LIVE_CONFIG = {
  enabled: true,
  tokenEndpoint:
    import.meta.env.VITE_GEMINI_LIVE_TOKEN_ENDPOINT || '/api/gemini-live-token',
} as const;

export type GeminiLiveConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'closed';

export interface GeminiLiveToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface GeminiLiveCallbacks {
  onStateChange?: (state: GeminiLiveConnectionState) => void;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string) => void;
  onToolCall?: (calls: GeminiLiveToolCall[]) => void;
  onError?: (error: Error) => void;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function downsampleTo16kPcm(input: Float32Array, inputSampleRate: number): ArrayBuffer {
  const targetRate = 16000;
  if (inputSampleRate === targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i += 1) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out.buffer;
  }

  const ratio = inputSampleRate / targetRate;
  const newLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(newLength);
  for (let i = 0; i < newLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += input[j];
      count += 1;
    }
    const avg = count > 0 ? sum / count : input[start] || 0;
    const s = Math.max(-1, Math.min(1, avg));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out.buffer;
}

/**
 * Gemini Live API (BidiGenerateContentConstrained) リアルタイム音声・映像クライアント
 */
export class GeminiLiveSession {
  private callbacks: GeminiLiveCallbacks;
  private state: GeminiLiveConnectionState = 'idle';
  private ws: WebSocket | null = null;
  private micStream: MediaStream | null = null;
  private inputAudioCtx: AudioContext | null = null;
  private outputAudioCtx: AudioContext | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private micMuted = false;
  private setupDone = false;
  private nextPlayTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();

  constructor(callbacks: GeminiLiveCallbacks = {}) {
    this.callbacks = callbacks;
  }

  getState(): GeminiLiveConnectionState {
    return this.state;
  }

  setMicMuted(muted: boolean): void {
    this.micMuted = muted;
  }

  private setState(next: GeminiLiveConnectionState): void {
    this.state = next;
    this.callbacks.onStateChange?.(next);
  }

  async connect(
    currentRole: 'kazuhiro' | 'yu',
    existingMicStream?: MediaStream,
    options?: {
      mode?: 'live_guide' | 'app_control';
      todayDate?: string;
      categories?: Array<{ id: string; name: string; type: 'income' | 'expense' }>;
      invoiceParties?: string[];
      invoiceItemPresets?: Array<{ name: string; amount: number }>;
    }
  ): Promise<void> {
    if (this.state === 'connecting' || this.state === 'connected') return;

    const currentUser = auth?.currentUser;
    if (!currentUser) {
      throw new Error('リアルタイム会話を利用するにはログインが必要です。');
    }

    this.setState('connecting');
    this.setupDone = false;

    try {
      // 1. ユーザー操作のコンテキスト内で AudioContext とマイク権限を先に確保（iOS Safari対策）
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      this.outputAudioCtx = new AudioCtx({ sampleRate: 24000 });
      if (this.outputAudioCtx.state === 'suspended') {
        await this.outputAudioCtx.resume();
      }

      if (existingMicStream) {
        this.micStream = existingMicStream;
      } else {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('このブラウザではマイク入力が利用できません。');
        }

        this.micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      }

      // 2. Workers から短命 Ephemeral Token を取得
      const idToken = await currentUser.getIdToken();
      const tokenRes = await fetch(GEMINI_LIVE_CONFIG.tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          currentRole,
          mode: options?.mode || 'live_guide',
          todayDate: options?.todayDate,
          categories: options?.categories,
          invoiceParties: options?.invoiceParties,
          invoiceItemPresets: options?.invoiceItemPresets,
        }),
      });

      if (!tokenRes.ok) {
        const errData = (await tokenRes.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errData?.error || `Live トークン取得エラー (${tokenRes.status})`);
      }

      const { token, model, wsUrl } = (await tokenRes.json()) as {
        token: string;
        model: string;
        wsUrl: string;
      };

      // 3. WebSocket 接続
      const fullWsUrl = `${wsUrl}?access_token=${encodeURIComponent(token)}`;
      await new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(fullWsUrl);
        this.ws = ws;
        let settled = false;

        ws.onopen = () => {
          // Constrained エンドポイントでも初回の setup フレーム送信が必要
          ws.send(JSON.stringify({ setup: { model } }));
        };

        ws.onmessage = async (event) => {
          try {
            const rawText =
              typeof event.data === 'string'
                ? event.data
                : event.data instanceof Blob
                  ? await event.data.text()
                  : '';
            if (!rawText) return;

            const msg = JSON.parse(rawText) as {
              setupComplete?: unknown;
              toolCall?: {
                functionCalls?: Array<{
                  id?: string;
                  name?: string;
                  args?: Record<string, unknown>;
                }>;
              };
              serverContent?: {
                interrupted?: boolean;
                inputTranscription?: { text?: string };
                outputTranscription?: { text?: string };
                modelTurn?: {
                  parts?: Array<{
                    text?: string;
                    inlineData?: { mimeType?: string; data?: string };
                  }>;
                };
              };
            };

            if (msg.setupComplete !== undefined && !this.setupDone) {
              this.setupDone = true;
              this.startMicStreaming();
              this.setState('connected');
              if (!settled) {
                settled = true;
                resolve();
              }
              return;
            }

            if (msg.toolCall?.functionCalls && msg.toolCall.functionCalls.length > 0) {
              const calls: GeminiLiveToolCall[] = msg.toolCall.functionCalls
                .filter((c) => Boolean(c.name))
                .map((c) => ({
                  id: c.id || crypto.randomUUID(),
                  name: c.name!,
                  args: c.args || {},
                }));
              if (calls.length > 0) {
                this.callbacks.onToolCall?.(calls);
              }
            }

            const sc = msg.serverContent;
            if (!sc) return;

            if (sc.interrupted) {
              this.stopAllPlayback();
            }

            if (sc.inputTranscription?.text) {
              this.callbacks.onInputTranscript?.(sc.inputTranscription.text);
            }

            if (sc.outputTranscription?.text) {
              this.callbacks.onOutputTranscript?.(sc.outputTranscription.text);
            }

            const parts = sc.modelTurn?.parts || [];
            for (const part of parts) {
              if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/pcm')) {
                this.enqueuePcmPlayback(part.inlineData.data);
              } else if (part.text) {
                this.callbacks.onOutputTranscript?.(part.text);
              }
            }
          } catch {
            // JSON パースエラー等は無視してセッション継続
          }
        };

        ws.onerror = () => {
          const err = new Error('Gemini Live への接続中に通信エラーが発生しました。');
          this.setState('error');
          this.callbacks.onError?.(err);
          if (!settled) {
            settled = true;
            reject(err);
          }
        };

        ws.onclose = (ev) => {
          this.cleanupAudio();
          if (this.state !== 'closed' && !this.setupDone) {
            const err = new Error(
              ev.reason || `Live セッションが切断されました (code: ${ev.code})`
            );
            this.setState('error');
            this.callbacks.onError?.(err);
            if (!settled) {
              settled = true;
              reject(err);
            }
            return;
          }
          if (this.state !== 'closed') {
            this.setState('closed');
          }
        };
      });
    } catch (err) {
      this.disconnect();
      this.setState('error');
      const errorObj = err instanceof Error ? err : new Error('Live 接続に失敗しました。');
      this.callbacks.onError?.(errorObj);
      throw errorObj;
    }
  }

  sendToolResponse(
    responses: Array<{ id: string; name: string; response: Record<string, unknown> }>
  ): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.setupDone) return;
    this.ws.send(
      JSON.stringify({
        toolResponse: {
          functionResponses: responses,
        },
      })
    );
  }

  private startMicStreaming(): void {
    if (!this.micStream) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx({ sampleRate: 16000 });
    this.inputAudioCtx = ctx;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const source = ctx.createMediaStreamSource(this.micStream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    this.scriptProcessor = processor;

    processor.onaudioprocess = (event) => {
      if (this.micMuted || !this.ws || this.ws.readyState !== WebSocket.OPEN || !this.setupDone) {
        return;
      }
      const inputData = event.inputBuffer.getChannelData(0);
      const pcmBuffer = downsampleTo16kPcm(inputData, ctx.sampleRate);
      const base64 = arrayBufferToBase64(pcmBuffer);
      this.ws.send(
        JSON.stringify({
          realtimeInput: {
            mediaChunks: [
              {
                mimeType: 'audio/pcm;rate=16000',
                data: base64,
              },
            ],
          },
        })
      );
    };

    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);
  }

  private enqueuePcmPlayback(base64Pcm: string): void {
    if (!this.outputAudioCtx) return;
    const ctx = this.outputAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const bytes = base64ToUint8Array(base64Pcm);
    const sampleCount = Math.floor(bytes.byteLength / 2);
    if (sampleCount === 0) return;

    const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, sampleCount);
    const float32 = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i += 1) {
      float32[i] = int16[i] / 32768;
    }

    const audioBuffer = ctx.createBuffer(1, sampleCount, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, this.nextPlayTime);
    this.nextPlayTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
    source.start(startAt);
  }

  private stopAllPlayback(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources.clear();
    this.nextPlayTime = 0;
  }

  sendVideoFrame(jpegBase64: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.setupDone) return;
    this.ws.send(
      JSON.stringify({
        realtimeInput: {
          mediaChunks: [
            {
              mimeType: 'image/jpeg',
              data: jpegBase64,
            },
          ],
        },
      })
    );
  }

  private cleanupAudio(): void {
    this.stopAllPlayback();
    if (this.scriptProcessor) {
      try {
        this.scriptProcessor.disconnect();
      } catch {
        // ignore
      }
      this.scriptProcessor = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.inputAudioCtx) {
      void this.inputAudioCtx.close().catch(() => undefined);
      this.inputAudioCtx = null;
    }
    if (this.outputAudioCtx) {
      void this.outputAudioCtx.close().catch(() => undefined);
      this.outputAudioCtx = null;
    }
  }

  disconnect(): void {
    this.setState('closed');
    this.cleanupAudio();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
          this.ws.close(1000, 'Client disconnected');
        }
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
