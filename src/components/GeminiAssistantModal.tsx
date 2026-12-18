import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckSquare,
  Edit3,
  Heart,
  ImagePlus,
  Images,
  Loader2,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  Radio,
  RotateCcw,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import {
  analyzeMediaWithGemini,
  interpretVoiceTask,
  type GeminiCalendarDraft,
  type GeminiMediaAnalysisResult,
  type GeminiMediaMode,
  type GeminiTaskDraft,
  type GeminiTodoDraft,
  type GeminiTransactionDraft,
  type GeminiWishlistDraft,
} from '../lib/geminiAssistantApi';
import {
  GeminiLiveSession,
  type GeminiLiveConnectionState,
} from '../lib/geminiLive';
import { saveLiveSnapshotImage } from '../lib/geminiHistoryService';
import type { AccountingSettings } from '../types/accounting';
import type {
  GeminiLiveHistorySession,
  GeminiLiveTurn,
} from '../types/geminiHistory';
import type { TodoAssignee, TodoPriority } from '../types/todo';
import type { WishlistCategory } from '../types/wishlist';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

/**
 * 添付画像準拠の Google Gemini 4色アイコン（上:赤・左:黄・下:緑・右/中央:青）
 */
export function GeminiSparkleIcon({
  className = 'h-6 w-6',
  variant = 'color',
}: {
  className?: string;
  variant?: 'color' | 'mono';
}) {
  const uid = useId().replace(/:/g, '');
  const blueGradId = `gemini-blue-${uid}`;
  const redGradId = `gemini-red-${uid}`;
  const yellowGradId = `gemini-yellow-${uid}`;
  const greenGradId = `gemini-green-${uid}`;

  // くびれが深く先端が細く丸い Gemini スパークルシルエット
  const starPath =
    'M12 1.4C12.38 1.4 12.68 1.66 12.82 2.08C14.15 6.85 17.15 9.85 21.92 11.18C22.34 11.32 22.6 11.62 22.6 12C22.6 12.38 22.34 12.68 21.92 12.82C17.15 14.15 14.15 17.15 12.82 21.92C12.68 22.34 12.38 22.6 12 22.6C11.62 22.6 11.32 22.34 11.18 21.92C9.85 17.15 6.85 14.15 2.08 12.82C1.66 12.68 1.4 12.38 1.4 12C1.4 11.62 1.66 11.32 2.08 11.18C6.85 9.85 9.85 6.85 11.18 2.08C11.32 1.66 11.62 1.4 12 1.4Z';

  if (variant === 'mono') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d={starPath} fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} drop-shadow-[0_1px_1.5px_rgba(15,23,42,0.14)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={blueGradId} x1="25%" y1="25%" x2="95%" y2="55%">
          <stop offset="0%" stopColor="#1D88FF" />
          <stop offset="100%" stopColor="#0D6EFD" />
        </linearGradient>
        <radialGradient id={redGradId} cx="50%" cy="10%" r="48%">
          <stop offset="0%" stopColor="#FF3B30" stopOpacity="1" />
          <stop offset="48%" stopColor="#FF4F45" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#FF3B30" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={yellowGradId} cx="10%" cy="50%" r="48%">
          <stop offset="0%" stopColor="#FFD000" stopOpacity="1" />
          <stop offset="52%" stopColor="#FFC107" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#FFD000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={greenGradId} cx="50%" cy="90%" r="48%">
          <stop offset="0%" stopColor="#18B858" stopOpacity="1" />
          <stop offset="48%" stopColor="#28C76F" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#18B858" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={starPath} fill={`url(#${blueGradId})`} />
      <path d={starPath} fill={`url(#${redGradId})`} />
      <path d={starPath} fill={`url(#${yellowGradId})`} />
      <path d={starPath} fill={`url(#${greenGradId})`} />
    </svg>
  );
}

type AssistantTab = 'voice' | 'media';
type MediaSubMode = 'capture' | 'live';

interface GeminiAssistantModalProps {
  open: boolean;
  onClose: () => void;
  currentRole: 'kazuhiro' | 'yu';
  settings: AccountingSettings;
  onExecuteTask: (draft: GeminiTaskDraft) => Promise<void>;
  onSaveToAlbum: (file: File, caption: string) => Promise<void>;
  onShareToMessage: (text: string, file: File) => Promise<void>;
  onSaveLiveHistory?: (session: GeminiLiveHistorySession) => Promise<void>;
}

const ACTION_META: Record<
  GeminiTaskDraft['action'],
  { label: string; colorClass: string; icon: typeof CheckSquare }
> = {
  add_todo: {
    label: 'ふたりToDo に追加',
    colorClass: 'bg-sky-500/15 text-sky-800 border-sky-200',
    icon: CheckSquare,
  },
  add_calendar_event: {
    label: 'カレンダー に予定追加',
    colorClass: 'bg-indigo-500/15 text-indigo-800 border-indigo-200',
    icon: Calendar,
  },
  add_wishlist_item: {
    label: 'ウィッシュリスト に追加',
    colorClass: 'bg-pink-500/15 text-pink-800 border-pink-200',
    icon: Heart,
  },
  add_transaction: {
    label: '収支・会計 に記録',
    colorClass: 'bg-emerald-500/15 text-emerald-800 border-emerald-200',
    icon: Wallet,
  },
};

export function GeminiAssistantModal({
  open,
  onClose,
  currentRole,
  settings,
  onExecuteTask,
  onSaveToAlbum,
  onShareToMessage,
  onSaveLiveHistory,
}: GeminiAssistantModalProps) {
  const [activeTab, setActiveTab] = useState<AssistantTab>('voice');
  const [mediaSubMode, setMediaSubMode] = useState<MediaSubMode>('capture');

  // 音声タスク指示 State
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interpreting, setInterpreting] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<GeminiTaskDraft | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [executingTask, setExecutingTask] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const transcriptRef = useRef('');
  const silenceTimerRef = useRef<number | null>(null);

  const clearSilenceTimer = () => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  };

  // カメラ・写真・動画分析 State
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [customQuestion, setCustomQuestion] = useState('');
  const [analyzingMedia, setAnalyzingMedia] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<GeminiMediaAnalysisResult | null>(
    null
  );
  const [savingAlbum, setSavingAlbum] = useState(false);
  const [sharingMessage, setSharingMessage] = useState(false);
  const [mediaActionDone, setMediaActionDone] = useState<string | null>(null);

  // Live 会話 State
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const fullscreenVideoRef = useRef<HTMLVideoElement>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveSessionRef = useRef<GeminiLiveSession | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveTurnsRef = useRef<GeminiLiveTurn[]>([]);
  const liveStartedAtRef = useRef<number>(0);
  const liveSessionIdRef = useRef<string>('');
  const liveSnapshotsRef = useRef<string[]>([]);
  const liveLastSnapshotAtRef = useRef<number>(0);
  const [liveCameraOn, setLiveCameraOn] = useState(false);
  const [liveFullscreen, setLiveFullscreen] = useState(false);
  const [liveState, setLiveState] = useState<GeminiLiveConnectionState>('idle');
  const [liveTurns, setLiveTurns] = useState<GeminiLiveTurn[]>([]);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);

  const liveCallActive = liveState === 'connecting' || liveState === 'connected';

  const appendLiveTurn = (role: 'user' | 'gemini', chunk: string) => {
    const clean = chunk;
    if (!clean) return;
    const prev = liveTurnsRef.current;
    const last = prev[prev.length - 1];
    let next: GeminiLiveTurn[];
    if (last && last.role === role) {
      next = [
        ...prev.slice(0, -1),
        { ...last, text: `${last.text}${clean}` },
      ];
    } else {
      next = [
        ...prev,
        {
          id: crypto.randomUUID(),
          role,
          text: clean,
          createdAt: Date.now(),
        },
      ];
    }
    liveTurnsRef.current = next;
    setLiveTurns(next);
  };

  const flushAndSaveLiveHistory = () => {
    const turns = liveTurnsRef.current
      .map((t) => ({ ...t, text: t.text.trim() }))
      .filter((t) => t.text.length > 0);
    if (turns.length === 0 || !onSaveLiveHistory) {
      return;
    }
    const sessionId = liveSessionIdRef.current || crypto.randomUUID();
    const startedAt = liveStartedAtRef.current || turns[0].createdAt;
    const endedAt = Date.now();
    const firstUserText = turns.find((t) => t.role === 'user')?.text;
    const title = firstUserText
      ? firstUserText.slice(0, 32)
      : `Live会話 (${new Intl.DateTimeFormat('ja-JP', {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(startedAt)})`;
    const snapshots =
      liveSnapshotsRef.current.length > 0 ? [...liveSnapshotsRef.current] : undefined;

    liveTurnsRef.current = [];
    liveStartedAtRef.current = 0;
    liveSessionIdRef.current = '';
    liveSnapshotsRef.current = [];
    liveLastSnapshotAtRef.current = 0;

    void onSaveLiveHistory({
      id: sessionId,
      title,
      speakerRole: currentRole,
      speakerName: currentRole === 'yu' ? 'ゆう' : 'かずひろ',
      turns,
      snapshots,
      startedAt,
      endedAt,
    }).catch(() => undefined);
  };

  const stopLiveCamera = () => {
    if (liveStreamRef.current) {
      liveStreamRef.current.getTracks().forEach((t) => t.stop());
      liveStreamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    if (fullscreenVideoRef.current) {
      fullscreenVideoRef.current.srcObject = null;
    }
    setLiveCameraOn(false);
    setLiveFullscreen(false);
  };

  const stopLiveSession = () => {
    if (liveSessionRef.current) {
      liveSessionRef.current.disconnect();
      liveSessionRef.current = null;
    }
    flushAndSaveLiveHistory();
    setLiveState('idle');
  };

  const speechSupported = Boolean(getSpeechRecognitionCtor());

  // Live 接続中かつカメラONのとき、1秒ごとに映像フレームを送信＆時々スナップショット保存
  useEffect(() => {
    if (!liveCameraOn || liveState !== 'connected') return;
    const timer = window.setInterval(() => {
      const video = liveFullscreen
        ? fullscreenVideoRef.current
        : liveVideoRef.current;
      const session = liveSessionRef.current;
      if (!video || !session || video.videoWidth === 0 || video.videoHeight === 0) return;

      const maxSide = 640;
      const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.max(1, Math.round(video.videoWidth * scale));
      const h = Math.max(1, Math.round(video.videoHeight * scale));

      if (!liveCanvasRef.current) {
        liveCanvasRef.current = document.createElement('canvas');
      }
      const canvas = liveCanvasRef.current;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      const comma = dataUrl.indexOf(',');
      if (comma >= 0) {
        session.sendVideoFrame(dataUrl.slice(comma + 1));
      }

      // 履歴用スナップショット（最大4枚、12秒間隔）
      const now = Date.now();
      if (
        liveSnapshotsRef.current.length < 4 &&
        now - liveLastSnapshotAtRef.current >= 12000 &&
        liveSessionIdRef.current
      ) {
        liveLastSnapshotAtRef.current = now;
        const snapIndex = liveSnapshotsRef.current.length;
        const sid = liveSessionIdRef.current;
        canvas.toBlob(
          (blob) => {
            if (!blob) return;
            void saveLiveSnapshotImage(sid, snapIndex, blob)
              .then((url) => {
                if (url && liveSnapshotsRef.current.length < 4) {
                  liveSnapshotsRef.current.push(url);
                }
              })
              .catch(() => undefined);
          },
          'image/jpeg',
          0.6
        );
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [liveCameraOn, liveState, liveFullscreen]);

  // iOS Safari 対策: 表示中の <video> 1つだけに MediaStream をバインドし再生を保証する
  useEffect(() => {
    const stream = liveStreamRef.current;
    const compactVideo = liveVideoRef.current;
    const fullVideo = fullscreenVideoRef.current;
    if (!liveCameraOn || !stream) return;

    if (liveFullscreen) {
      if (compactVideo) compactVideo.srcObject = null;
      if (fullVideo) {
        if (fullVideo.srcObject !== stream) fullVideo.srcObject = stream;
        void fullVideo.play().catch(() => undefined);
      }
    } else {
      if (fullVideo) fullVideo.srcObject = null;
      if (compactVideo) {
        if (compactVideo.srcObject !== stream) compactVideo.srcObject = stream;
        void compactVideo.play().catch(() => undefined);
      }
    }
  }, [liveFullscreen, liveCameraOn]);

  // 開くたびにデフォルト状態（音声タスク指示）にリセット
  useEffect(() => {
    if (!open) {
      clearSilenceTimer();
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      setListening(false);
      stopLiveSession();
      stopLiveCamera();
      return;
    }
    setActiveTab('voice');
    setMediaSubMode('capture');
    setVoiceError(null);
    setVoiceNotice(null);
    setDraft(null);
    setEditingDraft(false);
    setMediaError(null);
    setMediaActionDone(null);
    setLiveNotice(null);
    liveTurnsRef.current = [];
    setLiveTurns([]);
  }, [open]);

  // プレビューObjectURLのクリーンアップ
  useEffect(() => {
    return () => {
      if (mediaPreviewUrl) {
        URL.revokeObjectURL(mediaPreviewUrl);
      }
    };
  }, [mediaPreviewUrl]);

  const runInterpret = async (textToParse: string) => {
    const clean = textToParse.trim();
    if (!clean) {
      setVoiceError('音声またはテキストで指示を入力してください。');
      return;
    }
    setVoiceError(null);
    setVoiceNotice(null);
    setInterpreting(true);
    setDraft(null);
    setEditingDraft(false);

    try {
      const res = await interpretVoiceTask({
        transcript: clean,
        currentRole,
        categories: settings.categories,
      });
      if (res.status === 'matched') {
        setDraft(res.draft);
      } else {
        setVoiceError(res.message);
      }
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : 'AI解析に失敗しました。'
      );
    } finally {
      setInterpreting(false);
    }
  };

  const handleToggleListening = () => {
    if (listening) {
      clearSilenceTimer();
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError(
        'このブラウザは音声認識に対応していません。下のテキスト欄から入力してください。'
      );
      return;
    }

    setVoiceError(null);
    setVoiceNotice(null);
    setDraft(null);
    setEditingDraft(false);
    setTranscript('');
    transcriptRef.current = '';

    const recognition = new Ctor();
    recognition.lang = 'ja-JP';
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    const resetSilenceTimer = () => {
      clearSilenceTimer();
      silenceTimerRef.current = window.setTimeout(() => {
        recognitionRef.current?.stop();
      }, 3000);
    };

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0]?.transcript || '';
      }
      transcriptRef.current = combined;
      setTranscript(combined);
      if (combined.trim()) {
        resetSilenceTimer();
      }
    };

    recognition.onerror = (event) => {
      clearSilenceTimer();
      setListening(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setVoiceError(
          'マイクの使用が許可されていません。ブラウザの設定を確認するか、テキストで入力してください。'
        );
      } else if (event.error === 'no-speech') {
        setVoiceError('音声が聞き取れませんでした。もう一度お試しください。');
      } else if (event.error !== 'aborted') {
        setVoiceError('音声認識中にエラーが発生しました。');
      }
    };

    recognition.onend = () => {
      clearSilenceTimer();
      setListening(false);
      const finalText = transcriptRef.current.trim();
      if (finalText) {
        void runInterpret(finalText);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      clearSilenceTimer();
      setListening(false);
      setVoiceError('音声認識を開始できませんでした。');
    }
  };

  const handleConfirmDraft = async () => {
    if (!draft) return;
    if (
      draft.action === 'add_transaction' &&
      (!Number.isFinite(draft.amount) || draft.amount <= 0)
    ) {
      setVoiceError('金額を1円以上で入力してください（「修正」から変更できます）。');
      setEditingDraft(true);
      return;
    }
    if (!draft.title.trim()) {
      setVoiceError('タイトルを入力してください。');
      setEditingDraft(true);
      return;
    }

    setExecutingTask(true);
    setVoiceError(null);
    try {
      await onExecuteTask(draft);
      const label = ACTION_META[draft.action].label;
      setVoiceNotice(`「${draft.title}」を ${label} に登録しました！`);
      setDraft(null);
      setEditingDraft(false);
      setTranscript('');
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : '登録に失敗しました。'
      );
    } finally {
      setExecutingTask(false);
    }
  };

  const handleCancelDraft = () => {
    setDraft(null);
    setEditingDraft(false);
    setVoiceError(null);
  };

  const handleMediaSelected = (file: File | undefined) => {
    if (!file) return;
    if (mediaPreviewUrl) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    setMediaFile(file);
    setMediaPreviewUrl(URL.createObjectURL(file));
    setAnalysisResult(null);
    setMediaError(null);
    setMediaActionDone(null);
  };

  const handleResetMedia = () => {
    if (mediaPreviewUrl) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    setMediaFile(null);
    setMediaPreviewUrl(null);
    setAnalysisResult(null);
    setMediaError(null);
    setMediaActionDone(null);
    setCustomQuestion('');
  };

  const handleAnalyzeMedia = async (targetMode: GeminiMediaMode = 'summary') => {
    if (!mediaFile) {
      setMediaError('先にカメラで撮影するか、写真・動画を選んでください。');
      return;
    }
    setAnalyzingMedia(true);
    setMediaError(null);
    setMediaActionDone(null);

    try {
      const result = await analyzeMediaWithGemini({
        file: mediaFile,
        mode: targetMode,
        customQuestion,
      });
      setAnalysisResult(result);
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'AI分析に失敗しました。'
      );
    } finally {
      setAnalyzingMedia(false);
    }
  };

  const handleSaveAlbumClick = async () => {
    if (!mediaFile || !analysisResult) return;
    if (mediaFile.type.startsWith('video/')) {
      setMediaError('アルバム保存は写真（画像）のみ対応しています。動画は「メッセージで共有」をご利用ください。');
      return;
    }
    setSavingAlbum(true);
    setMediaError(null);
    try {
      const caption = `【AI${analysisResult.mode === 'deep_dive' ? '深掘り解説' : '要約'}】${analysisResult.title}\n${analysisResult.analysis}`;
      await onSaveToAlbum(mediaFile, caption.slice(0, 500));
      setMediaActionDone('アルバムに保存しました！');
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'アルバムへの保存に失敗しました。'
      );
    } finally {
      setSavingAlbum(false);
    }
  };

  const handleShareMessageClick = async () => {
    if (!mediaFile || !analysisResult) return;
    setSharingMessage(true);
    setMediaError(null);
    try {
      const modeLabel = analysisResult.mode === 'deep_dive' ? '深掘り解説' : '要約';
      const text = `【Gemini ${modeLabel}】${analysisResult.title}\n\n${analysisResult.analysis}`;
      await onShareToMessage(text, mediaFile);
      setMediaActionDone('メッセージで共有しました！');
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'メッセージの送信に失敗しました。'
      );
    } finally {
      setSharingMessage(false);
    }
  };

  const handleSwitchTab = (nextTab: AssistantTab) => {
    if (nextTab === activeTab) return;
    if (listening) {
      clearSilenceTimer();
      recognitionRef.current?.abort();
      setListening(false);
    }
    if (nextTab !== 'media') {
      stopLiveSession();
      stopLiveCamera();
    }
    setActiveTab(nextTab);
  };

  useEffect(() => {
    if (!liveCameraOn) return;
    const video = liveVideoRef.current;
    const stream = liveStreamRef.current;
    if (!video || !stream) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    void video.play().catch(() => undefined);
  }, [liveCameraOn]);

  const handleToggleLiveCall = async () => {
    if (liveCallActive) {
      stopLiveSession();
      stopLiveCamera();
      setLiveNotice(null);
      return;
    }

    setLiveNotice(null);
    liveTurnsRef.current = [];
    liveStartedAtRef.current = Date.now();
    liveSessionIdRef.current = crypto.randomUUID();
    liveSnapshotsRef.current = [];
    liveLastSnapshotAtRef.current = 0;
    setLiveTurns([]);

    let audioOnlyStream: MediaStream | undefined;

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const combinedStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: { facingMode: { ideal: 'environment' } },
        });
        const videoTracks = combinedStream.getVideoTracks();
        const audioTracks = combinedStream.getAudioTracks();
        if (videoTracks.length > 0) {
          const videoStream = new MediaStream(videoTracks);
          liveStreamRef.current = videoStream;
          setLiveCameraOn(true);
          if (liveVideoRef.current) {
            liveVideoRef.current.srcObject = videoStream;
            void liveVideoRef.current.play().catch(() => undefined);
          }
        }
        if (audioTracks.length > 0) {
          audioOnlyStream = new MediaStream(audioTracks);
        }
      } catch {
        // カメラ不可の場合は GeminiLiveSession 側で音声のみ取得へフォールバック
      }
    }

    const session = new GeminiLiveSession({
      onStateChange: (next) => {
        setLiveState(next);
        if (next === 'closed' || next === 'error') {
          flushAndSaveLiveHistory();
          stopLiveCamera();
        }
      },
      onInputTranscript: (text) => {
        appendLiveTurn('user', text);
      },
      onOutputTranscript: (text) => {
        appendLiveTurn('gemini', text);
      },
      onError: (err) => {
        setLiveNotice(err.message);
      },
    });

    liveSessionRef.current = session;

    try {
      await session.connect(currentRole, audioOnlyStream);
    } catch (err) {
      stopLiveCamera();
      setLiveNotice(
        err instanceof Error ? err.message : 'Live API への接続に失敗しました。'
      );
    }
  };

  const isVideoFile = Boolean(mediaFile?.type.startsWith('video/'));

  return (
    <FloatingModal
      open={open}
      onClose={onClose}
      title="Gemini アシスタント"
      variant="sheet"
    >
      <div className="space-y-5">
        {/* 機能切り替えタブ（音声タスク / カメラ分析） */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-900/6 p-1.5">
          <button
            type="button"
            onClick={() => handleSwitchTab('voice')}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-extrabold transition active:scale-[0.98] ${
              activeTab === 'voice'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Mic className="h-5 w-5 text-indigo-600" />
            <span>音声タスク</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchTab('media')}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-extrabold transition active:scale-[0.98] ${
              activeTab === 'media'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="h-5 w-5 text-violet-600" />
            <span>カメラ分析</span>
          </button>
        </div>

        {/* ==================== 機能A：音声タスク指示 ==================== */}
        {activeTab === 'voice' && (
          <div className="space-y-4">
            {/* マイク操作エリア */}
            <div className="flex flex-col items-center rounded-3xl border border-white/80 bg-white/75 p-5 text-center shadow-xs">
              <button
                type="button"
                onClick={handleToggleListening}
                disabled={interpreting || executingTask}
                aria-label={listening ? '音声入力を停止' : '話しかける'}
                className={`relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 disabled:opacity-60 ${
                  listening
                    ? 'bg-rose-500 ring-8 ring-rose-400/30 animate-pulse'
                    : 'bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500'
                }`}
              >
                {listening ? (
                  <MicOff className="h-9 w-9" />
                ) : (
                  <Mic className="h-9 w-9" />
                )}
              </button>

              <p className="mt-3 text-base font-extrabold text-slate-900">
                {listening
                  ? '聞き取り中…（3秒無音で送信 / タップで即送信）'
                  : interpreting
                    ? 'Gemini が内容を解析しています…'
                    : 'マイクをタップして話しかける'}
              </p>

              {!speechSupported && (
                <p className="mt-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
                  音声認識非対応ブラウザのため、下のテキスト欄をご利用ください。
                </p>
              )}
            </div>

            {/* テキスト入力・修正＆送信欄 */}
            <div className="flex gap-2">
              <input
                type="text"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void runInterpret(transcript);
                  }
                }}
                placeholder="認識結果の編集・テキスト入力もできます"
                className="min-w-0 flex-1 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={interpreting || !transcript.trim()}
                onClick={() => void runInterpret(transcript)}
                className="flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-95 disabled:opacity-40"
              >
                {interpreting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
                <span>解析</span>
              </button>
            </div>

            {voiceError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm font-bold text-rose-700">
                {voiceError}
              </div>
            )}

            {voiceNotice && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-extrabold text-emerald-800">
                <Check className="h-5 w-5 shrink-0" />
                <span>{voiceNotice}</span>
              </div>
            )}

            {/* 確認カード（「登録」「修正」「取消」） */}
            {draft && (
              <div className="space-y-4 rounded-3xl border border-indigo-200/80 bg-white/95 p-5 shadow-md">
                {(() => {
                  const meta = ACTION_META[draft.action];
                  const Icon = meta.icon;
                  return (
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${meta.colorClass}`}
                      >
                        <Icon className="h-4 w-4" />
                        {meta.label}
                      </span>
                      <span className="text-xs font-bold text-slate-400">
                        内容を確認してください
                      </span>
                    </div>
                  );
                })()}

                {!editingDraft ? (
                  <DraftPreviewCard draft={draft} settings={settings} />
                ) : (
                  <DraftEditForm
                    draft={draft}
                    settings={settings}
                    onChange={setDraft}
                  />
                )}

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={executingTask}
                    onClick={handleCancelDraft}
                    className="flex items-center justify-center gap-1 rounded-2xl bg-slate-900/8 py-3.5 text-sm font-extrabold text-slate-700 transition active:scale-95 disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>取消</span>
                  </button>

                  <button
                    type="button"
                    disabled={executingTask}
                    onClick={() => setEditingDraft((prev) => !prev)}
                    className="flex items-center justify-center gap-1 rounded-2xl bg-amber-500/15 py-3.5 text-sm font-extrabold text-amber-800 transition active:scale-95 disabled:opacity-50"
                  >
                    <Edit3 className="h-4 w-4" />
                    <span>{editingDraft ? '確認' : '修正'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={executingTask}
                    onClick={() => void handleConfirmDraft()}
                    className="flex items-center justify-center gap-1 rounded-2xl bg-indigo-600 py-3.5 text-sm font-extrabold text-white shadow-md transition active:scale-95 disabled:opacity-50"
                  >
                    {executingTask ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    <span>登録</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== 機能B：カメラ・写真・動画で分析 ==================== */}
        {activeTab === 'media' && (
          <div className="space-y-4">
            {/* 非表示のファイル入力（カメラ撮影 / アルバム・動画選択） */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handleMediaSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <input
              ref={mediaInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => {
                handleMediaSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {/* カメラ / メディア / Live 切り替えボタン */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  stopLiveSession();
                  stopLiveCamera();
                  setMediaSubMode('capture');
                  cameraInputRef.current?.click();
                }}
                className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-3.5 text-sm font-extrabold shadow-xs transition active:scale-95 ${
                  mediaSubMode === 'capture'
                    ? 'border-white/90 bg-white/95 text-slate-900'
                    : 'border-white/80 bg-white/75 text-slate-700'
                }`}
              >
                <Camera className="h-4 w-4 shrink-0 text-violet-600" />
                <span>カメラ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopLiveSession();
                  stopLiveCamera();
                  setMediaSubMode('capture');
                  mediaInputRef.current?.click();
                }}
                className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-3.5 text-sm font-extrabold shadow-xs transition active:scale-95 ${
                  mediaSubMode === 'capture'
                    ? 'border-white/90 bg-white/95 text-slate-900'
                    : 'border-white/80 bg-white/75 text-slate-700'
                }`}
              >
                <ImagePlus className="h-4 w-4 shrink-0 text-sky-600" />
                <span>メディア</span>
              </button>

              <button
                type="button"
                onClick={() => setMediaSubMode('live')}
                className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-3.5 text-sm font-extrabold shadow-xs transition active:scale-95 ${
                  mediaSubMode === 'live'
                    ? 'border-emerald-500 bg-emerald-50/90 text-emerald-950'
                    : 'border-white/80 bg-white/75 text-slate-700'
                }`}
              >
                <Radio className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Live</span>
              </button>
            </div>

            {mediaSubMode === 'capture' && (
              <>

            {/* 選択中メディアのプレビュー + リセットボタン */}
            {mediaPreviewUrl && (
              <div className="relative overflow-hidden rounded-3xl border border-white/80 bg-slate-900/5">
                {isVideoFile ? (
                  <video
                    src={mediaPreviewUrl}
                    controls
                    playsInline
                    className="max-h-60 w-full bg-black object-contain"
                  />
                ) : (
                  <img
                    src={mediaPreviewUrl}
                    alt="分析対象プレビュー"
                    className="max-h-60 w-full object-contain"
                  />
                )}
                <button
                  type="button"
                  onClick={handleResetMedia}
                  aria-label="メディアを消してリセット"
                  className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full bg-slate-900/75 px-3 py-1.5 text-xs font-extrabold text-white shadow-md backdrop-blur-sm transition active:scale-95"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>消す</span>
                </button>
              </div>
            )}

            {/* 任意の追加質問 + 分析ボタン（まずは要約） */}
            <div className="space-y-2.5">
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => setCustomQuestion(e.target.value)}
                placeholder="質問があれば入力（例：時代背景や見どころは？）"
                className="w-full rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none"
              />

              <button
                type="button"
                disabled={!mediaFile || analyzingMedia}
                onClick={() => void handleAnalyzeMedia('summary')}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3.5 text-base font-extrabold text-white shadow-md transition active:scale-[0.99] disabled:opacity-45"
              >
                {analyzingMedia ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Gemini が分析しています…</span>
                  </>
                ) : (
                  <>
                    <GeminiSparkleIcon className="h-5 w-5" variant="mono" />
                    <span>AIで分析する</span>
                  </>
                )}
              </button>
            </div>

            {mediaError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm font-bold text-rose-700">
                {mediaError}
              </div>
            )}

            {mediaActionDone && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-extrabold text-emerald-800">
                <Check className="h-5 w-5 shrink-0" />
                <span>{mediaActionDone}</span>
              </div>
            )}

            {/* 分析結果表示 + さらに深掘り + アルバム保存 / メッセージ共有ボタン */}
            {analysisResult && (
              <div className="space-y-4 rounded-3xl border border-white/90 bg-white/95 p-5 shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-black text-slate-900">
                    {analysisResult.title}
                  </h3>
                  <span className="shrink-0 rounded-full bg-violet-500/12 px-2.5 py-1 text-[11px] font-extrabold text-violet-800">
                    {analysisResult.mode === 'deep_dive' ? '深掘り解説' : '要約'}
                  </span>
                </div>

                <div className="whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-slate-800">
                  {analysisResult.analysis}
                </div>

                {analysisResult.mode === 'summary' && (
                  <button
                    type="button"
                    disabled={analyzingMedia}
                    onClick={() => void handleAnalyzeMedia('deep_dive')}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50/85 px-4 py-3 text-sm font-extrabold text-violet-900 transition active:scale-[0.98] disabled:opacity-50"
                  >
                    {analyzingMedia ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <BookOpen className="h-4 w-4 text-violet-600" />
                    )}
                    <span>さらに深掘り</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={savingAlbum || sharingMessage || isVideoFile}
                    onClick={() => void handleSaveAlbumClick()}
                    title={isVideoFile ? 'アルバムは写真のみ対応しています' : undefined}
                    className="flex items-center justify-center gap-1.5 rounded-2xl bg-slate-900/8 px-3 py-3 text-sm font-extrabold text-slate-800 transition active:scale-95 disabled:opacity-45"
                  >
                    {savingAlbum ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Images className="h-4 w-4 text-sky-600" />
                    )}
                    <span>アルバムへ保存</span>
                  </button>

                  <button
                    type="button"
                    disabled={savingAlbum || sharingMessage}
                    onClick={() => void handleShareMessageClick()}
                    className="flex items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-3 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-95 disabled:opacity-45"
                  >
                    {sharingMessage ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <MessageCircle className="h-4 w-4" />
                    )}
                    <span>メッセージで共有</span>
                  </button>
                </div>
              </div>
            )}
              </>
            )}

            {/* Live 会話（リアルタイム音声・映像 UI） */}
            {mediaSubMode === 'live' && (
              <div className="space-y-4">
                {/* ステータス・カメラプレビュー枠 */}
                <div className="relative flex min-h-[220px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-white/80 bg-slate-900/90 text-white shadow-inner">
                  <video
                    ref={liveVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`h-56 w-full object-cover ${liveCameraOn ? 'block' : 'hidden'}`}
                  />
                  {!liveCameraOn && (
                    <div className="flex flex-col items-center gap-3 p-6 text-center">
                      <div
                        className={`flex h-16 w-16 items-center justify-center rounded-full ${
                          liveCallActive
                            ? 'bg-emerald-500/20 text-emerald-300 ring-4 ring-emerald-400/30 animate-pulse'
                            : 'bg-white/10 text-white/80'
                        }`}
                      >
                        <Radio className="h-8 w-8" />
                      </div>
                      <div className="text-base font-extrabold">
                        {liveState === 'connecting'
                          ? 'Gemini Live に接続中…'
                          : liveState === 'connected'
                            ? '話しかけてください'
                            : 'Gemini Live リアルタイム会話'}
                      </div>
                    </div>
                  )}

                  {/* 左上ライブバッジ */}
                  <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 text-[11px] font-extrabold backdrop-blur-md">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        liveState === 'connected'
                          ? 'bg-emerald-400 animate-pulse'
                          : liveState === 'connecting'
                            ? 'bg-amber-400 animate-pulse'
                            : 'bg-slate-400'
                      }`}
                    />
                    <span>
                      {liveState === 'connected'
                        ? 'LIVE 会話中'
                        : liveState === 'connecting'
                          ? '接続中'
                          : 'スタンバイ'}
                    </span>
                  </div>

                  {/* 右上全画面ボタン（カメラON時） */}
                  {liveCameraOn && (
                    <button
                      type="button"
                      onClick={() => setLiveFullscreen(true)}
                      aria-label="カメラを全画面にする"
                      className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/55 px-3 py-1.5 text-xs font-extrabold text-white backdrop-blur-md transition active:scale-95"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>全画面</span>
                    </button>
                  )}
                </div>

                {/* 縮小時の会話テキスト表示 */}
                {!liveFullscreen && liveTurns.length > 0 && (
                  <div className="max-h-48 space-y-2 overflow-y-auto rounded-2xl border border-white/80 bg-white/85 p-3.5 text-xs shadow-xs">
                    {liveTurns.map((turn) => (
                      <div
                        key={turn.id}
                        className={
                          turn.role === 'user'
                            ? 'font-semibold text-slate-600'
                            : 'font-bold text-slate-900'
                        }
                      >
                        <span
                          className={`mr-1.5 font-extrabold ${
                            turn.role === 'user' ? 'text-indigo-700' : 'text-emerald-700'
                          }`}
                        >
                          {turn.role === 'user' ? 'あなた:' : 'Gemini:'}
                        </span>
                        {turn.text}
                      </div>
                    ))}
                  </div>
                )}

                {liveNotice && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-xs font-bold leading-relaxed text-rose-700">
                    {liveNotice}
                  </div>
                )}

                {/* コントロールバー（開始/終了ボタンのみ：開始でマイク＆カメラ自動ON） */}
                <div className="flex items-center justify-center pt-1">
                  <button
                    type="button"
                    disabled={liveState === 'connecting'}
                    onClick={() => void handleToggleLiveCall()}
                    aria-label={liveCallActive ? '通話を終了' : 'リアルタイム会話を開始'}
                    className={`flex h-14 w-44 items-center justify-center gap-2 rounded-full font-extrabold text-white shadow-lg transition active:scale-95 disabled:opacity-60 ${
                      liveCallActive
                        ? 'bg-rose-600'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-600'
                    }`}
                  >
                    {liveState === 'connecting' ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span className="text-sm">接続中</span>
                      </>
                    ) : liveCallActive ? (
                      <>
                        <PhoneOff className="h-5 w-5" />
                        <span className="text-sm">終了</span>
                      </>
                    ) : (
                      <>
                        <Phone className="h-5 w-5" />
                        <span className="text-sm">開始</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 全画面カメラオーバーレイ */}
                {liveFullscreen &&
                  liveCameraOn &&
                  typeof document !== 'undefined' &&
                  createPortal(
                    <div className="fixed inset-0 z-[70] flex flex-col bg-black">
                      <video
                        ref={fullscreenVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="h-full w-full object-cover"
                      />

                      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
                        <div className="flex items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-1.5 text-xs font-extrabold text-white backdrop-blur-md">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              liveState === 'connected'
                                ? 'bg-emerald-400 animate-pulse'
                                : 'bg-amber-400 animate-pulse'
                            }`}
                          />
                          <span>{liveState === 'connected' ? 'LIVE 会話中' : '接続中'}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setLiveFullscreen(false)}
                          aria-label="カメラを縮小してテキストを表示"
                          className="flex items-center gap-1.5 rounded-full bg-black/60 px-4 py-2 text-xs font-extrabold text-white backdrop-blur-md transition active:scale-95"
                        >
                          <Minimize2 className="h-4 w-4" />
                          <span>縮小（テキスト）</span>
                        </button>
                      </div>

                      <div className="absolute inset-x-0 bottom-0 flex justify-center pb-[max(2rem,env(safe-area-inset-bottom))]">
                        <button
                          type="button"
                          onClick={() => void handleToggleLiveCall()}
                          className="flex h-14 w-44 items-center justify-center gap-2 rounded-full bg-rose-600 font-extrabold text-white shadow-xl transition active:scale-95"
                        >
                          <PhoneOff className="h-5 w-5" />
                          <span className="text-sm">終了</span>
                        </button>
                      </div>
                    </div>,
                    document.body
                  )}
              </div>
            )}
          </div>
        )}
      </div>
    </FloatingModal>
  );
}

function DraftPreviewCard({
  draft,
  settings,
}: {
  draft: GeminiTaskDraft;
  settings: AccountingSettings;
}) {
  if (draft.action === 'add_todo') {
    const assigneeLabel =
      draft.assignee === 'kazuhiro'
        ? 'かずひろ'
        : draft.assignee === 'yu'
          ? 'ゆう'
          : 'ふたり';
    const priorityLabel =
      draft.priority === 'high' ? '高' : draft.priority === 'low' ? '低' : '通常';
    return (
      <div className="space-y-2 text-sm">
        <div className="text-lg font-black text-slate-900">{draft.title}</div>
        <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
          <span className="rounded-xl bg-slate-100 px-2.5 py-1">
            担当: {assigneeLabel}
          </span>
          <span className="rounded-xl bg-slate-100 px-2.5 py-1">
            優先度: {priorityLabel}
          </span>
          {draft.dueDate && (
            <span className="rounded-xl bg-slate-100 px-2.5 py-1">
              期限: {draft.dueDate}
            </span>
          )}
        </div>
        {draft.memo && (
          <div className="text-xs font-semibold text-slate-500">メモ: {draft.memo}</div>
        )}
      </div>
    );
  }

  if (draft.action === 'add_calendar_event') {
    return (
      <div className="space-y-2 text-sm">
        <div className="text-lg font-black text-slate-900">{draft.title}</div>
        <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
          <span className="rounded-xl bg-slate-100 px-2.5 py-1">
            日付: {draft.date}
          </span>
          <span className="rounded-xl bg-slate-100 px-2.5 py-1">
            時間: {draft.allDay ? '終日' : `${draft.startTime || '--:--'} 〜 ${draft.endTime || '--:--'}`}
          </span>
          {draft.location && (
            <span className="rounded-xl bg-slate-100 px-2.5 py-1">
              場所: {draft.location}
            </span>
          )}
        </div>
        {draft.memo && (
          <div className="text-xs font-semibold text-slate-500">メモ: {draft.memo}</div>
        )}
      </div>
    );
  }

  if (draft.action === 'add_wishlist_item') {
    const catLabels: Record<WishlistCategory, string> = {
      item: 'ほしいモノ',
      place: '行きたい場所',
      food: '食べたいモノ',
      experience: 'やりたい体験',
      other: 'その他',
    };
    return (
      <div className="space-y-2 text-sm">
        <div className="text-lg font-black text-slate-900">{draft.title}</div>
        <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
          <span className="rounded-xl bg-slate-100 px-2.5 py-1">
            種類: {catLabels[draft.category]}
          </span>
          {draft.priceEstimate && (
            <span className="rounded-xl bg-slate-100 px-2.5 py-1">
              予算目安: ¥{draft.priceEstimate.toLocaleString()}
            </span>
          )}
        </div>
        {draft.memo && (
          <div className="text-xs font-semibold text-slate-500">メモ: {draft.memo}</div>
        )}
      </div>
    );
  }

  const catName =
    settings.categories.find((c) => c.id === draft.categoryId)?.name ||
    draft.categoryId;

  return (
    <div className="space-y-2 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-lg font-black text-slate-900">{draft.title}</span>
        <span
          className={`text-xl font-black ${
            draft.type === 'income' ? 'text-emerald-600' : 'text-slate-900'
          }`}
        >
          {draft.type === 'income' ? '+' : '-'}¥{draft.amount.toLocaleString()}
        </span>
      </div>
      <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
        <span className="rounded-xl bg-slate-100 px-2.5 py-1">
          日付: {draft.date}
        </span>
        <span className="rounded-xl bg-slate-100 px-2.5 py-1">
          カテゴリ: {catName}
        </span>
        <span className="rounded-xl bg-slate-100 px-2.5 py-1">
          税率: {draft.taxRate}%
        </span>
      </div>
      {draft.memo && (
        <div className="text-xs font-semibold text-slate-500">メモ: {draft.memo}</div>
      )}
    </div>
  );
}

function DraftEditForm({
  draft,
  settings,
  onChange,
}: {
  draft: GeminiTaskDraft;
  settings: AccountingSettings;
  onChange: (next: GeminiTaskDraft) => void;
}) {
  if (draft.action === 'add_todo') {
    const d: GeminiTodoDraft = draft;
    return (
      <div className="space-y-2.5 text-sm">
        <input
          type="text"
          value={d.title}
          onChange={(e) => onChange({ ...d, title: e.target.value })}
          placeholder="タイトル"
          className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-900"
        />
        <div className="grid grid-cols-3 gap-2">
          <input
            type="date"
            value={d.dueDate || ''}
            onChange={(e) =>
              onChange({ ...d, dueDate: e.target.value || undefined })
            }
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold text-slate-900"
          />
          <select
            value={d.assignee}
            onChange={(e) =>
              onChange({ ...d, assignee: e.target.value as TodoAssignee })
            }
            className="rounded-xl border border-slate-200 px-2 py-2 text-xs font-bold text-slate-900"
          >
            <option value="shared">ふたり</option>
            <option value="kazuhiro">かずひろ</option>
            <option value="yu">ゆう</option>
          </select>
          <select
            value={d.priority}
            onChange={(e) =>
              onChange({ ...d, priority: e.target.value as TodoPriority })
            }
            className="rounded-xl border border-slate-200 px-2 py-2 text-xs font-bold text-slate-900"
          >
            <option value="normal">通常</option>
            <option value="high">高</option>
            <option value="low">低</option>
          </select>
        </div>
      </div>
    );
  }

  if (draft.action === 'add_calendar_event') {
    const d: GeminiCalendarDraft = draft;
    return (
      <div className="space-y-2.5 text-sm">
        <input
          type="text"
          value={d.title}
          onChange={(e) => onChange({ ...d, title: e.target.value })}
          placeholder="予定のタイトル"
          className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-900"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            value={d.date}
            onChange={(e) => onChange({ ...d, date: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
          />
          <label className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800">
            <input
              type="checkbox"
              checked={d.allDay}
              onChange={(e) => onChange({ ...d, allDay: e.target.checked })}
            />
            終日
          </label>
        </div>
        {!d.allDay && (
          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              value={d.startTime || ''}
              onChange={(e) => onChange({ ...d, startTime: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
            />
            <input
              type="time"
              value={d.endTime || ''}
              onChange={(e) => onChange({ ...d, endTime: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
            />
          </div>
        )}
      </div>
    );
  }

  if (draft.action === 'add_wishlist_item') {
    const d: GeminiWishlistDraft = draft;
    return (
      <div className="space-y-2.5 text-sm">
        <input
          type="text"
          value={d.title}
          onChange={(e) => onChange({ ...d, title: e.target.value })}
          placeholder="項目名"
          className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-900"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            value={d.category}
            onChange={(e) =>
              onChange({ ...d, category: e.target.value as WishlistCategory })
            }
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
          >
            <option value="item">ほしいモノ</option>
            <option value="place">行きたい場所</option>
            <option value="food">食べたいモノ</option>
            <option value="experience">やりたい体験</option>
            <option value="other">その他</option>
          </select>
          <input
            type="number"
            value={d.priceEstimate ?? ''}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange({
                ...d,
                priceEstimate: Number.isFinite(v) && v > 0 ? Math.round(v) : undefined,
              });
            }}
            placeholder="予算目安（円）"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
          />
        </div>
      </div>
    );
  }

  const d: GeminiTransactionDraft = draft;
  const filteredCats = settings.categories.filter((c) => c.type === d.type);
  return (
    <div className="space-y-2.5 text-sm">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() =>
            onChange({
              ...d,
              type: 'expense',
              categoryId:
                settings.categories.find((c) => c.type === 'expense')?.id ||
                d.categoryId,
            })
          }
          className={`rounded-xl py-2 text-xs font-extrabold ${
            d.type === 'expense'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          支出
        </button>
        <button
          type="button"
          onClick={() =>
            onChange({
              ...d,
              type: 'income',
              categoryId:
                settings.categories.find((c) => c.type === 'income')?.id ||
                d.categoryId,
            })
          }
          className={`rounded-xl py-2 text-xs font-extrabold ${
            d.type === 'income'
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          収入
        </button>
      </div>
      <input
        type="text"
        value={d.title}
        onChange={(e) => onChange({ ...d, title: e.target.value })}
        placeholder="内容・店名"
        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-900"
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          type="number"
          value={d.amount || ''}
          onChange={(e) =>
            onChange({ ...d, amount: Math.max(0, Math.round(Number(e.target.value) || 0)) })
          }
          placeholder="金額（円）"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
        />
        <input
          type="date"
          value={d.date}
          onChange={(e) => onChange({ ...d, date: e.target.value })}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
        />
      </div>
      <select
        value={d.categoryId}
        onChange={(e) => onChange({ ...d, categoryId: e.target.value })}
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
      >
        {(filteredCats.length > 0 ? filteredCats : settings.categories).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}
