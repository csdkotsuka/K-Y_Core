import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Check,
  CheckSquare,
  Edit3,
  FileText,
  Heart,
  Loader2,
  MapPin,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  Radio,
  RotateCcw,
  Trash2,
  Wallet,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import {
  getTodayJst,
  parseAddDraftFromToolCall,
  type GeminiAppActionDraft,
  type GeminiCalendarDraft,
  type GeminiDeleteDraft,
  type GeminiInvoiceDraft,
  type GeminiTaskDraft,
  type GeminiTodoDraft,
  type GeminiTransactionDraft,
  type GeminiWishlistDraft,
} from '../lib/geminiAssistantApi';
import {
  GeminiLiveSession,
  type GeminiLiveConnectionState,
  type GeminiLiveToolCall,
} from '../lib/geminiLive';
import { saveLiveSnapshotImage } from '../lib/geminiHistoryService';
import {
  getAppleMapsNavUrl,
  getGoogleMapsNavUrl,
  PSPO_STORES,
} from '../lib/pspoStoresData';
import type { AccountingSettings, TransactionRecord } from '../types/accounting';
import type { CalendarEvent } from '../types/calendar';
import type {
  GeminiLiveHistorySession,
  GeminiLiveLocation,
  GeminiLiveTurn,
} from '../types/geminiHistory';
import type { InvoiceItemPreset, InvoiceParty } from '../types/invoice';
import type { PspoStore } from '../types/pspo';
import type { TodoAssignee, TodoItem, TodoPriority } from '../types/todo';
import type { WishlistCategory, WishlistItem } from '../types/wishlist';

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

type AssistantTab = 'voice' | 'live';

interface GeminiAssistantModalProps {
  open: boolean;
  onClose: () => void;
  currentRole: 'kazuhiro' | 'yu';
  settings: AccountingSettings;
  todos: TodoItem[];
  calendarEvents: CalendarEvent[];
  wishlistItems: WishlistItem[];
  records: TransactionRecord[];
  invoiceParties?: InvoiceParty[];
  invoiceItemPresets?: InvoiceItemPreset[];
  onExecuteTask: (draft: GeminiAppActionDraft) => Promise<void>;
  onSaveLiveHistory?: (session: GeminiLiveHistorySession) => Promise<void>;
  onOpenPspo?: (options?: {
    storeId?: string;
    keyword?: string;
    openDetail?: boolean;
  }) => void;
}

const ACTION_META: Record<
  GeminiAppActionDraft['action'],
  { label: string; colorClass: string; icon: typeof CheckSquare; isDelete?: boolean }
> = {
  add_todo: {
    label: 'ふたりToDo に追加',
    colorClass: 'bg-sky-500/15 text-sky-800 border-sky-200',
    icon: CheckSquare,
  },
  delete_todo: {
    label: 'ふたりToDo から削除',
    colorClass: 'bg-rose-500/15 text-rose-800 border-rose-200',
    icon: Trash2,
    isDelete: true,
  },
  add_calendar_event: {
    label: 'カレンダー に予定追加',
    colorClass: 'bg-indigo-500/15 text-indigo-800 border-indigo-200',
    icon: Calendar,
  },
  delete_calendar_event: {
    label: 'カレンダー から予定削除',
    colorClass: 'bg-rose-500/15 text-rose-800 border-rose-200',
    icon: Trash2,
    isDelete: true,
  },
  add_wishlist_item: {
    label: 'ウィッシュリスト に追加',
    colorClass: 'bg-pink-500/15 text-pink-800 border-pink-200',
    icon: Heart,
  },
  delete_wishlist_item: {
    label: 'ウィッシュリスト から削除',
    colorClass: 'bg-rose-500/15 text-rose-800 border-rose-200',
    icon: Trash2,
    isDelete: true,
  },
  add_transaction: {
    label: '収支・会計 に記録',
    colorClass: 'bg-emerald-500/15 text-emerald-800 border-emerald-200',
    icon: Wallet,
  },
  delete_transaction: {
    label: '収支・会計 から削除',
    colorClass: 'bg-rose-500/15 text-rose-800 border-rose-200',
    icon: Trash2,
    isDelete: true,
  },
  create_invoice: {
    label: '請求書を作成',
    colorClass: 'bg-sky-500/15 text-sky-800 border-sky-200',
    icon: FileText,
  },
};

function normalizePspoSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60)
    )
    .replace(/[・･\u3000]/g, ' ')
    .replace(/p\s*spo|pspo/g, 'ぴーすぽ')
    .replace(/\s+/g, ' ')
    .trim();
}

function searchPspoStores(query?: string, feature?: string): PspoStore[] {
  const qNorm = normalizePspoSearchText(query || '');
  const qCompact = qNorm.replace(/\s+/g, '');
  const f = (feature || '').trim().toLowerCase();

  return PSPO_STORES.filter((store) => {
    if (f) {
      if (f === 'study_room') {
        if (!store.has_study_room) return false;
      } else if (
        f in store.features &&
        !store.features[f as keyof PspoStore['features']]
      ) {
        return false;
      }
    }
    if (!qNorm) return true;
    const rawHaystack = [
      store.name,
      store.title,
      store.furigana || '',
      store.area_name,
      store.address,
      store.hours,
      ...store.tags,
    ].join(' ');
    const haystackNorm = normalizePspoSearchText(rawHaystack);
    const haystackCompact = haystackNorm.replace(/\s+/g, '');
    if (qCompact && haystackCompact.includes(qCompact)) {
      return true;
    }
    return qNorm.split(/\s+/).every((part) => haystackNorm.includes(part));
  }).slice(0, 6);
}

export function GeminiAssistantModal({
  open,
  onClose,
  currentRole,
  settings,
  todos,
  calendarEvents,
  wishlistItems,
  records,
  invoiceParties = [],
  invoiceItemPresets = [],
  onExecuteTask,
  onSaveLiveHistory,
  onOpenPspo,
}: GeminiAssistantModalProps) {
  const [activeTab, setActiveTab] = useState<AssistantTab>('voice');

  // アプリ操作（Gemini Live + Function Calling）State
  const appSessionRef = useRef<GeminiLiveSession | null>(null);
  const [appState, setAppState] = useState<GeminiLiveConnectionState>('idle');
  const [appUserText, setAppUserText] = useState('');
  const [appGeminiText, setAppGeminiText] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<GeminiAppActionDraft | null>(null);
  const [pspoResults, setPspoResults] = useState<PspoStore[] | null>(null);
  const [pspoQuery, setPspoQuery] = useState('');
  const [editingDraft, setEditingDraft] = useState(false);
  const [executingTask, setExecutingTask] = useState(false);

  const appCallActive = appState === 'connecting' || appState === 'connected';

  // ライブ解説（Gemini Live 映像＋音声）State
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
  const liveLocationRef = useRef<GeminiLiveLocation | null>(null);
  const [liveCameraOn, setLiveCameraOn] = useState(false);
  const [liveFullscreen, setLiveFullscreen] = useState(false);
  const [liveState, setLiveState] = useState<GeminiLiveConnectionState>('idle');
  const [liveTurns, setLiveTurns] = useState<GeminiLiveTurn[]>([]);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);

  const liveCallActive = liveState === 'connecting' || liveState === 'connected';

  const refreshLiveLocation = async (): Promise<GeminiLiveLocation | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 6000,
          maximumAge: 60000,
        });
      });
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      let areaLabel = '';
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
            String(lat)
          )}&lon=${encodeURIComponent(String(lng))}&accept-language=ja&zoom=10`
        );
        if (res.ok) {
          const data = (await res.json()) as {
            address?: {
              province?: string;
              state?: string;
              city?: string;
              town?: string;
              village?: string;
              county?: string;
            };
          };
          const a = data.address;
          if (a) {
            const pref = a.province || a.state || '';
            const city = a.city || a.town || a.village || a.county || '';
            areaLabel = `${pref}${city}`.trim();
          }
        }
      } catch {
        // 住所取得に失敗しても緯度・経度は保持する
      }
      const loc: GeminiLiveLocation = areaLabel ? { lat, lng, areaLabel } : { lat, lng };
      liveLocationRef.current = loc;
      return loc;
    } catch {
      return null;
    }
  };

  const stopAppSession = () => {
    if (appSessionRef.current) {
      appSessionRef.current.disconnect();
      appSessionRef.current = null;
    }
    setAppState('idle');
  };

  const appendLiveTurn = (role: 'user' | 'gemini', chunk: string) => {
    if (!chunk) return;
    const prev = liveTurnsRef.current;
    const last = prev[prev.length - 1];
    let next: GeminiLiveTurn[];
    if (last && last.role === role) {
      next = [
        ...prev.slice(0, -1),
        { ...last, text: `${last.text}${chunk}` },
      ];
    } else {
      next = [
        ...prev,
        {
          id: crypto.randomUUID(),
          role,
          text: chunk,
          createdAt: Date.now(),
        },
      ];
    }
    liveTurnsRef.current = next;
    setLiveTurns(next);
  };

  const appendLiveSnapshot = (
    imageUrl: string,
    capturedAt: number,
    location?: GeminiLiveLocation | null
  ) => {
    if (!imageUrl) return;
    const next: GeminiLiveTurn[] = [
      ...liveTurnsRef.current,
      {
        id: crypto.randomUUID(),
        role: 'snapshot',
        text: '',
        imageUrl,
        ...(location ? { location } : {}),
        createdAt: capturedAt,
      },
    ];
    liveTurnsRef.current = next;
    setLiveTurns(next);
  };

  const flushAndSaveLiveHistory = () => {
    const turns = liveTurnsRef.current
      .map((t) => ({ ...t, text: t.text.trim() }))
      .filter((t) => t.text.length > 0 || Boolean(t.imageUrl));
    if (!turns.some((t) => t.text.length > 0) || !onSaveLiveHistory) {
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
    liveLocationRef.current = null;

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

      const now = Date.now();
      if (
        liveSnapshotsRef.current.length < 4 &&
        now - liveLastSnapshotAtRef.current >= 12000 &&
        liveSessionIdRef.current
      ) {
        liveLastSnapshotAtRef.current = now;
        const snapIndex = liveSnapshotsRef.current.length;
        const sid = liveSessionIdRef.current;
        const locPromise = liveLocationRef.current
          ? Promise.resolve(liveLocationRef.current)
          : refreshLiveLocation();
        canvas.toBlob(
          (blob) => {
            if (!blob) return;
            void Promise.all([
              saveLiveSnapshotImage(sid, snapIndex, blob),
              locPromise.catch(() => null),
            ])
              .then(([url, loc]) => {
                if (
                  url &&
                  liveSessionIdRef.current === sid &&
                  liveSnapshotsRef.current.length < 4
                ) {
                  liveSnapshotsRef.current.push(url);
                  appendLiveSnapshot(url, now, loc || liveLocationRef.current);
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

  // iOS Safari 対策: 表示中の <video> 1つだけに MediaStream をバインド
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

  // 開くたびにデフォルト状態（アプリ操作）にリセット
  useEffect(() => {
    if (!open) {
      stopAppSession();
      stopLiveSession();
      stopLiveCamera();
      return;
    }
    setActiveTab('voice');
    setVoiceError(null);
    setVoiceNotice(null);
    setAppUserText('');
    setAppGeminiText('');
    setDraft(null);
    setPspoResults(null);
    setPspoQuery('');
    setEditingDraft(false);
    setLiveNotice(null);
    liveTurnsRef.current = [];
    setLiveTurns([]);
  }, [open]);

  const handleAppToolCalls = (calls: GeminiLiveToolCall[], session: GeminiLiveSession) => {
    const responses: Array<{ id: string; name: string; response: Record<string, unknown> }> = [];
    let matchedDraft: GeminiAppActionDraft | null = null;
    let matchedPspo: PspoStore[] | null = null;
    let matchedPspoQuery = '';
    let notFoundMsg: string | null = null;

    for (const call of calls) {
      const { id, name, args } = call;

      const addDraft = parseAddDraftFromToolCall({
        name,
        args,
        currentRole,
        categories: settings.categories,
      });
      if (addDraft) {
        matchedDraft = addDraft;
        responses.push({
          id,
          name,
          response: { ok: true, message: '確認カードを表示しました。' },
        });
        continue;
      }

      if (name === 'delete_todo') {
        const kw = String(args.titleKeyword || '').trim().toLowerCase();
        const found = todos.find(
          (t) => !t.completed && t.title.toLowerCase().includes(kw)
        ) || todos.find((t) => t.title.toLowerCase().includes(kw));
        if (found) {
          matchedDraft = {
            action: 'delete_todo',
            targetId: found.id,
            title: found.title,
            subtitle: found.dueDate ? `期限: ${found.dueDate}` : undefined,
          };
          responses.push({ id, name, response: { ok: true, title: found.title } });
        } else {
          notFoundMsg = `「${args.titleKeyword || ''}」に一致するToDoが見つかりませんでした。`;
          responses.push({ id, name, response: { ok: false, error: notFoundMsg } });
        }
        continue;
      }

      if (name === 'delete_calendar_event') {
        const kw = String(args.titleKeyword || '').trim().toLowerCase();
        const dateFilter = typeof args.date === 'string' ? args.date : '';
        const found = calendarEvents.find(
          (ev) =>
            ev.title.toLowerCase().includes(kw) &&
            (!dateFilter || ev.date === dateFilter)
        );
        if (found) {
          matchedDraft = {
            action: 'delete_calendar_event',
            targetId: found.href,
            title: found.title,
            subtitle: `${found.date}${found.startTime ? ` ${found.startTime}` : ''}`,
          };
          responses.push({ id, name, response: { ok: true, title: found.title } });
        } else {
          notFoundMsg = `「${args.titleKeyword || ''}」に一致する予定が見つかりませんでした。`;
          responses.push({ id, name, response: { ok: false, error: notFoundMsg } });
        }
        continue;
      }

      if (name === 'delete_wishlist_item') {
        const kw = String(args.titleKeyword || '').trim().toLowerCase();
        const found = wishlistItems.find((w) => w.title.toLowerCase().includes(kw));
        if (found) {
          matchedDraft = {
            action: 'delete_wishlist_item',
            targetId: found.id,
            title: found.title,
            subtitle: found.priceEstimate
              ? `予算目安: ¥${found.priceEstimate.toLocaleString()}`
              : undefined,
          };
          responses.push({ id, name, response: { ok: true, title: found.title } });
        } else {
          notFoundMsg = `「${args.titleKeyword || ''}」に一致するウィッシュリスト項目が見つかりませんでした。`;
          responses.push({ id, name, response: { ok: false, error: notFoundMsg } });
        }
        continue;
      }

      if (name === 'delete_transaction') {
        const kw = String(args.titleKeyword || '').trim().toLowerCase();
        const amt = Number(args.amount);
        const found = records.find(
          (r) =>
            r.status !== 'void' &&
            r.title.toLowerCase().includes(kw) &&
            (!Number.isFinite(amt) || amt <= 0 || r.amount === Math.round(amt))
        );
        if (found) {
          matchedDraft = {
            action: 'delete_transaction',
            targetId: found.id,
            title: found.title,
            subtitle: `${found.date} / ¥${found.amount.toLocaleString()}`,
          };
          responses.push({ id, name, response: { ok: true, title: found.title } });
        } else {
          notFoundMsg = `「${args.titleKeyword || ''}」に一致する収支明細が見つかりませんでした。`;
          responses.push({ id, name, response: { ok: false, error: notFoundMsg } });
        }
        continue;
      }

      if (name === 'search_pspo_stores') {
        const q = typeof args.query === 'string' ? args.query : '';
        const feat = typeof args.feature === 'string' ? args.feature : '';
        const hits = searchPspoStores(q, feat);
        matchedPspo = hits;
        matchedPspoQuery = q.trim();
        responses.push({
          id,
          name,
          response: {
            ok: true,
            count: hits.length,
            stores: hits.map((s) => ({ name: s.name, address: s.address, hours: s.hours })),
          },
        });
      }
    }

    if (responses.length > 0) {
      session.sendToolResponse(responses);
    }

    if (matchedDraft) {
      setDraft(matchedDraft);
      setPspoResults(null);
      setPspoQuery('');
      setVoiceError(null);
      // 確認カードが出たら無駄な待機トークンを使わないよう少し待って自動切断
      window.setTimeout(() => stopAppSession(), 1200);
    } else if (matchedPspo !== null) {
      setPspoResults(matchedPspo);
      setPspoQuery(matchedPspoQuery);
      setDraft(null);
      setVoiceError(
        matchedPspo.length === 0 ? '条件に合う P・SPO 店舗が見つかりませんでした。' : null
      );
    } else if (notFoundMsg) {
      setVoiceError(notFoundMsg);
    }
  };

  const handleToggleAppControl = async () => {
    if (appCallActive) {
      stopAppSession();
      return;
    }

    setVoiceError(null);
    setVoiceNotice(null);
    setDraft(null);
    setPspoResults(null);
    setPspoQuery('');
    setEditingDraft(false);
    setAppUserText('');
    setAppGeminiText('');

    const session = new GeminiLiveSession({
      onStateChange: (next) => {
        setAppState(next);
      },
      onInputTranscript: (text) => {
        setAppUserText((prev) => `${prev}${text}`);
      },
      onOutputTranscript: (text) => {
        setAppGeminiText((prev) => `${prev}${text}`);
      },
      onToolCall: (calls) => {
        handleAppToolCalls(calls, session);
      },
      onError: (err) => {
        setVoiceError(err.message);
      },
    });

    appSessionRef.current = session;

    try {
      await session.connect(currentRole, undefined, {
        mode: 'app_control',
        todayDate: getTodayJst(),
        categories: settings.categories.map((c) => ({
          id: c.id,
          name: c.name,
          type: c.type,
        })),
        invoiceParties: invoiceParties.map((p) => p.name),
        invoiceItemPresets: invoiceItemPresets.map((pr) => ({
          name: pr.name,
          amount: Math.round(pr.unit * pr.unitPrice),
        })),
      });
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : 'Live 接続に失敗しました。'
      );
    }
  };

  const handleConfirmDraft = async () => {
    if (!draft) return;
    if (
      (draft.action === 'add_transaction' || draft.action === 'create_invoice') &&
      (!Number.isFinite(draft.amount) || draft.amount <= 0)
    ) {
      setVoiceError('金額を1円以上で入力してください（「修正」から変更できます）。');
      setEditingDraft(true);
      return;
    }
    if (draft.action === 'create_invoice') {
      if (!draft.itemName.trim()) {
        setVoiceError('請求項目を入力してください。');
        setEditingDraft(true);
        return;
      }
    } else if (!draft.title.trim()) {
      setVoiceError('タイトルを入力してください。');
      setEditingDraft(true);
      return;
    }

    setExecutingTask(true);
    setVoiceError(null);
    try {
      await onExecuteTask(draft);
      const meta = ACTION_META[draft.action];
      const displayTitle =
        draft.action === 'create_invoice' ? draft.itemName : draft.title;
      setVoiceNotice(
        meta.isDelete
          ? `「${displayTitle}」を削除しました！`
          : draft.action === 'create_invoice'
            ? `「${displayTitle}」の請求書を開きました！`
            : `「${displayTitle}」を ${meta.label} に登録しました！`
      );
      setDraft(null);
      setEditingDraft(false);
      setAppUserText('');
      setAppGeminiText('');
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : '操作の実行に失敗しました。'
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

  const handleSwitchTab = (nextTab: AssistantTab) => {
    if (nextTab === activeTab) return;
    if (nextTab !== 'voice') {
      stopAppSession();
    }
    if (nextTab !== 'live') {
      stopLiveSession();
      stopLiveCamera();
    }
    setActiveTab(nextTab);
  };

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
    liveLocationRef.current = null;
    setLiveTurns([]);
    void refreshLiveLocation();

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
      await session.connect(currentRole, audioOnlyStream, { mode: 'live_guide' });
    } catch (err) {
      stopLiveCamera();
      setLiveNotice(
        err instanceof Error ? err.message : 'Live API への接続に失敗しました。'
      );
    }
  };

  const isDeleteDraft =
    draft &&
    (draft.action === 'delete_todo' ||
      draft.action === 'delete_calendar_event' ||
      draft.action === 'delete_wishlist_item' ||
      draft.action === 'delete_transaction');

  return (
    <FloatingModal
      open={open}
      onClose={onClose}
      title="Gemini アシスタント"
      variant="sheet"
      fullScreen={activeTab === 'live' && liveCallActive}
    >
      <div className="space-y-5">
        {/* 機能切り替えタブ（アプリ操作 / ライブ解説） */}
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
            <span>アプリ操作</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchTab('live')}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-extrabold transition active:scale-[0.98] ${
              activeTab === 'live'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radio className="h-5 w-5 text-emerald-600" />
            <span>ライブ解説</span>
          </button>
        </div>

        {/* ==================== 機能A：アプリ操作（Gemini Live + Function Calling） ==================== */}
        {activeTab === 'voice' && (
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-3xl border border-white/80 bg-white/75 p-5 text-center shadow-xs">
              <button
                type="button"
                disabled={appState === 'connecting' || executingTask}
                onClick={() => void handleToggleAppControl()}
                aria-label={appCallActive ? '音声操作を終了' : '話しかける'}
                className={`relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 disabled:opacity-60 ${
                  appState === 'connected'
                    ? 'bg-rose-500 ring-8 ring-rose-400/30 animate-pulse'
                    : appState === 'connecting'
                      ? 'bg-amber-500'
                      : 'bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500'
                }`}
              >
                {appState === 'connecting' ? (
                  <Loader2 className="h-9 w-9 animate-spin" />
                ) : appCallActive ? (
                  <MicOff className="h-9 w-9" />
                ) : (
                  <Mic className="h-9 w-9" />
                )}
              </button>

              <p className="mt-3 text-base font-extrabold text-slate-900">
                {appState === 'connecting'
                  ? 'Gemini Live に接続中…'
                  : appState === 'connected'
                    ? '話しかけてください（タップで終了）'
                    : 'マイクをタップして話しかける'}
              </p>
            </div>

            {/* 目視確認エリア（読み取り専用） */}
            {(appUserText.trim() || appGeminiText.trim()) && (
              <div className="space-y-2 rounded-2xl border border-white/80 bg-white/85 px-4 py-3 text-xs shadow-xs">
                {appUserText.trim() && (
                  <div className="font-semibold text-slate-700">
                    <span className="mr-1.5 font-extrabold text-indigo-700">あなた:</span>
                    {appUserText}
                  </div>
                )}
                {appGeminiText.trim() && (
                  <div className="font-bold text-slate-900">
                    <span className="mr-1.5 font-extrabold text-emerald-700">Gemini:</span>
                    {appGeminiText}
                  </div>
                )}
              </div>
            )}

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

            {/* P・SPO 施設検索結果 */}
            {pspoResults && pspoResults.length > 0 && (
              <div className="space-y-3 rounded-3xl border border-sky-200/80 bg-white/95 p-5 shadow-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-500/12 px-3 py-1 text-xs font-extrabold text-sky-800">
                    <MapPin className="h-3.5 w-3.5" />
                    P・SPO 検索結果（{pspoResults.length}件）
                  </span>
                  {onOpenPspo && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPspo({
                          storeId: pspoResults.length === 1 ? pspoResults[0].id : undefined,
                          keyword:
                            pspoQuery ||
                            (pspoResults.length === 1 ? pspoResults[0].name : undefined),
                        });
                      }}
                      className="rounded-full bg-slate-900 px-3 py-1 text-xs font-extrabold text-white transition active:scale-95"
                    >
                      P・SPOナビで開く
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {pspoResults.map((store) => (
                    <div
                      key={store.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 text-xs"
                    >
                      <div className="text-sm font-black text-slate-900">{store.name}</div>
                      <div className="mt-0.5 font-semibold text-slate-600">{store.address}</div>
                      <div className="mt-0.5 font-bold text-slate-500">
                        {store.hours.replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim()}
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <a
                          href={getAppleMapsNavUrl(store)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-extrabold text-white transition active:scale-95"
                        >
                          Appleマップでナビ
                        </a>
                        <a
                          href={getGoogleMapsNavUrl(store)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-slate-800 transition active:scale-95"
                        >
                          Googleマップ
                        </a>
                        {onOpenPspo && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenPspo({
                                storeId: store.id,
                                keyword: pspoQuery || store.name,
                                openDetail: true,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-500/12 px-3 py-1.5 text-[11px] font-extrabold text-sky-800 transition active:scale-95"
                          >
                            詳細
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 確認カード（追加・削除） */}
            {draft && (
              <div
                className={`space-y-4 rounded-3xl border bg-white/95 p-5 shadow-md ${
                  isDeleteDraft ? 'border-rose-200/80' : 'border-indigo-200/80'
                }`}
              >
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

                {isDeleteDraft ? (
                  <div className="space-y-1.5">
                    <div className="text-lg font-black text-slate-900">
                      {(draft as GeminiDeleteDraft).title}
                    </div>
                    {(draft as GeminiDeleteDraft).subtitle && (
                      <div className="text-xs font-bold text-slate-500">
                        {(draft as GeminiDeleteDraft).subtitle}
                      </div>
                    )}
                  </div>
                ) : !editingDraft ? (
                  <DraftPreviewCard draft={draft as GeminiTaskDraft} settings={settings} />
                ) : (
                  <DraftEditForm
                    draft={draft as GeminiTaskDraft}
                    settings={settings}
                    onChange={setDraft}
                  />
                )}

                <div
                  className={`grid gap-2 pt-1 ${
                    isDeleteDraft ? 'grid-cols-2' : 'grid-cols-3'
                  }`}
                >
                  <button
                    type="button"
                    disabled={executingTask}
                    onClick={handleCancelDraft}
                    className="flex items-center justify-center gap-1 rounded-2xl bg-slate-900/8 py-3.5 text-sm font-extrabold text-slate-700 transition active:scale-95 disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>取消</span>
                  </button>

                  {!isDeleteDraft && (
                    <button
                      type="button"
                      disabled={executingTask}
                      onClick={() => setEditingDraft((prev) => !prev)}
                      className="flex items-center justify-center gap-1 rounded-2xl bg-amber-500/15 py-3.5 text-sm font-extrabold text-amber-800 transition active:scale-95 disabled:opacity-50"
                    >
                      <Edit3 className="h-4 w-4" />
                      <span>{editingDraft ? '確認' : '修正'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={executingTask}
                    onClick={() => void handleConfirmDraft()}
                    className={`flex items-center justify-center gap-1 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-md transition active:scale-95 disabled:opacity-50 ${
                      isDeleteDraft ? 'bg-rose-600' : 'bg-indigo-600'
                    }`}
                  >
                    {executingTask ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isDeleteDraft ? (
                      <Trash2 className="h-4 w-4" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    <span>{isDeleteDraft ? '削除する' : '登録'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== 機能B：ライブ解説（Gemini Live 映像＋音声） ==================== */}
        {activeTab === 'live' && (
          <div className="space-y-3">
            {/* コントロールバー（上部に固定配置して終了ボタンを押しやすくする） */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                disabled={liveState === 'connecting'}
                onClick={() => void handleToggleLiveCall()}
                aria-label={liveCallActive ? '通話を終了' : 'リアルタイム会話を開始'}
                className={`flex h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full font-extrabold text-white shadow-md transition active:scale-95 disabled:opacity-60 ${
                  liveCallActive
                    ? 'bg-rose-600'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-600'
                }`}
              >
                {liveState === 'connecting' ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span className="text-sm">接続中...</span>
                  </>
                ) : liveCallActive ? (
                  <>
                    <PhoneOff className="h-5 w-5" />
                    <span className="text-sm">ライブを終了する</span>
                  </>
                ) : (
                  <>
                    <Phone className="h-5 w-5" />
                    <span className="text-sm">ライブ解説を開始</span>
                  </>
                )}
              </button>
            </div>

            {liveNotice && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-xs font-bold leading-relaxed text-rose-700">
                {liveNotice}
              </div>
            )}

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
                        : 'Gemini Live リアルタイム解説'}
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

            {/* 縮小時の会話テキスト表示（映像の下でスクロール可能） */}
            {!liveFullscreen && liveTurns.length > 0 && (
              <div
                className={`space-y-2 overflow-y-auto overscroll-contain rounded-2xl border border-white/80 bg-white/85 p-3.5 text-xs shadow-xs ${
                  liveCallActive ? 'max-h-[42dvh]' : 'max-h-56'
                }`}
              >
                {liveTurns.map((turn) =>
                  turn.imageUrl ? (
                    <div
                      key={turn.id}
                      className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-900/5"
                    >
                      <img
                        src={turn.imageUrl}
                        alt="会話中のカメラ映像"
                        className="max-h-28 w-full object-cover"
                      />
                    </div>
                  ) : (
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
                  )
                )}
              </div>
            )}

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
                      className="mr-12 flex items-center gap-1.5 rounded-full bg-black/60 px-4 py-2 text-xs font-extrabold text-white backdrop-blur-md transition active:scale-95 sm:mr-0"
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

  if (draft.action === 'create_invoice') {
    return (
      <div className="space-y-2 text-sm">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-lg font-black text-slate-900">{draft.itemName}</div>
          <div className="text-xl font-black text-sky-700">
            ¥{draft.amount.toLocaleString()}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
          {draft.senderName && (
            <span className="rounded-xl bg-slate-100 px-2.5 py-1">
              請求元: {draft.senderName}
            </span>
          )}
          {draft.recipientName && (
            <span className="rounded-xl bg-slate-100 px-2.5 py-1">
              宛名: {draft.recipientName}
            </span>
          )}
          <span className="rounded-xl bg-slate-100 px-2.5 py-1">
            件名: {draft.subject}
          </span>
          <span className="rounded-xl bg-slate-100 px-2.5 py-1">
            発行日: {draft.issueDate}
          </span>
        </div>
        {draft.remarks && (
          <div className="text-xs font-semibold text-slate-500">備考: {draft.remarks}</div>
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

  if (draft.action === 'create_invoice') {
    const inv: GeminiInvoiceDraft = draft;
    return (
      <div className="space-y-2.5 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={inv.senderName || ''}
            onChange={(e) => onChange({ ...inv, senderName: e.target.value })}
            placeholder="請求元（から）"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
          />
          <input
            type="text"
            value={inv.recipientName || ''}
            onChange={(e) => onChange({ ...inv, recipientName: e.target.value })}
            placeholder="宛名（へ）"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
          />
        </div>
        <input
          type="text"
          value={inv.itemName}
          onChange={(e) => onChange({ ...inv, itemName: e.target.value })}
          placeholder="請求項目"
          className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-900"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            value={inv.amount || ''}
            onChange={(e) =>
              onChange({
                ...inv,
                amount: Math.max(0, Math.round(Number(e.target.value) || 0)),
              })
            }
            placeholder="金額（円）"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
          />
          <input
            type="date"
            value={inv.issueDate}
            onChange={(e) => onChange({ ...inv, issueDate: e.target.value })}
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
