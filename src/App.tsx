import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  Calculator,
  Calendar,
  Check,
  CheckSquare,
  Compass,
  Copy,
  FileText,
  FolderOpen,
  Heart,
  Home,
  Images,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Phone,
  Radar,
  Radio,
  RefreshCw,
  Settings,
  Share,
  Utensils,
  X,
} from 'lucide-react';
import { AlbumBottomNav, type AlbumFilter } from './components/AlbumBottomNav';
import { AlbumUploadModal } from './components/AlbumUploadModal';
import { AlbumView } from './components/AlbumView';
import { BottomGlassNav, type AccountingTab } from './components/BottomGlassNav';
import { CalendarBottomNav } from './components/CalendarBottomNav';
import { CalendarEventModal } from './components/CalendarEventModal';
import { CalendarView, type CalendarViewMode } from './components/CalendarView';
import { ConsultingBottomNav } from './components/ConsultingBottomNav';
import { ConsultingView } from './components/ConsultingView';
import { FloatingModal } from './components/FloatingModal';
import {
  GeminiAssistantModal,
  GeminiSparkleIcon,
} from './components/GeminiAssistantModal';
import { GeminiHistoryView } from './components/GeminiHistoryView';
import { GuideBottomNav } from './components/GuideBottomNav';
import { GuideView } from './components/GuideView';
import { HomeView } from './components/HomeView';
import { InvoiceBottomNav, type InvoiceTab } from './components/InvoiceBottomNav';
import { InvoiceView } from './components/InvoiceView';
import { KazuhiroBackgroundPhotos } from './components/KazuhiroBackgroundPhotos';
import { LoginView } from './components/LoginView';
import { MealBottomNav } from './components/MealBottomNav';
import { MealLogView } from './components/MealLogView';
import { MealScanModal } from './components/MealScanModal';
import { MessagesView } from './components/MessagesView';
import { MochikunCompanion } from './components/MochikunCompanion';
import { PasskeyHubView } from './components/PasskeyHubView';
import { PspoBottomNav } from './components/PspoBottomNav';
import { PspoView } from './components/PspoView';
import { ScanModal } from './components/ScanModal';
import { SettingsView } from './components/SettingsView';
import { SharedSpaceBottomNav } from './components/SharedSpaceBottomNav';
import { SharedSpaceModal } from './components/SharedSpaceModal';
import { SharedSpaceView, type SharedAuthorFilter } from './components/SharedSpaceView';
import { TodoBottomNav } from './components/TodoBottomNav';
import { TodoModal } from './components/TodoModal';
import { TodoView, type AssigneeFilter } from './components/TodoView';
import { TransactionsView, type TransactionFilter } from './components/TransactionsView';
import { WelcomeView } from './components/WelcomeView';
import { WishlistBottomNav } from './components/WishlistBottomNav';
import { WishlistModal } from './components/WishlistModal';
import { WishlistView, type WishlistAuthorFilter } from './components/WishlistView';
import { YuPasskeyGateView } from './components/YuPasskeyGateView';
import {
  fetchSettings,
  fetchTransactions,
  saveSettings,
  saveTransaction,
  updateTransaction,
  uploadReceiptImage,
} from './lib/accountingService';
import { checkForNewAppVersion, forceHardReloadToLatest } from './lib/appVersion';
import {
  APP_MODULES,
  DEFAULT_SETTINGS,
  PREVIEW_TODOS,
  PREVIEW_TRANSACTIONS,
} from './lib/defaults';
import {
  deletePhoto,
  subscribePhotos,
  updatePhoto,
  uploadAlbumPhotos,
} from './lib/albumService';
import {
  createICloudEvent,
  deleteICloudEvent,
  fetchICloudCalendars,
  fetchICloudEvents,
  updateICloudEvent,
} from './lib/calendarApi';
import { auth, isFirebaseConfigured } from './lib/firebase';
import type { GeminiAppActionDraft } from './lib/geminiAssistantApi';
import type { GuideCategory } from './lib/guideData';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  deleteMessage,
  fetchNotificationSettings,
  saveNotificationSettings,
  sendMessage,
  subscribeMessages,
  toggleMessageReaction,
} from './lib/messageService';
import { registerPushToken, triggerPushNotify } from './lib/pushClient';
import { deleteTodo, saveTodo, subscribeTodos, updateTodo } from './lib/todoService';
import {
  deleteWishlistItem,
  saveWishlistItem,
  subscribeWishlist,
  updateWishlistItem,
} from './lib/wishlistService';
import {
  deleteSharedGroup,
  deleteSharedItem,
  saveSharedGroup,
  saveSharedItem,
  subscribeSharedGroups,
  subscribeSharedItems,
  updateSharedItem,
} from './lib/sharedSpaceService';
import {
  fetchCompanionEnabled,
  fetchLastSeenModules,
  fetchUserAvatarRole,
  inferRoleFromUser,
  recordModuleActivity,
  saveCompanionEnabled,
  saveLastSeenModule,
  saveUserAvatarRole,
  subscribeModuleActivity,
  type LastSeenModules,
  type ModuleActivityMap,
  type UserAvatarRole,
} from './lib/userProfileService';
import type { AccountingSettings, AppModuleId, TransactionRecord } from './types/accounting';
import type { PhotoItem } from './types/album';
import type {
  CalendarEvent,
  CreateCalendarEventPayload,
  ICloudCalendar,
  UpdateCalendarEventPayload,
} from './types/calendar';
import type { ChatMessage, MessageLocation, MessageNotificationSettings } from './types/message';
import type {
  SharedGroup,
  SharedItemFilterType,
  SharedSpaceItem,
} from './types/sharedSpace';
import { createEmptyConsultingState } from './lib/consultingData';
import { saveConsultingState, subscribeConsultingState } from './lib/consultingService';
import {
  deleteInvoiceItemPreset,
  deleteInvoiceParty,
  deleteInvoicePdfRecord,
  saveInvoiceItemPreset,
  saveInvoiceParty,
  saveInvoicePdfRecord,
  seedInvoicePartiesIfNeeded,
  setInvoicePdfHidden,
  subscribeInvoiceHistory,
  subscribeInvoiceItemPresets,
  subscribeInvoiceParties,
  updateInvoicePdfFilename,
} from './lib/invoiceService';
import { deliverPdfBlob, generateInvoicePdfBlob } from './lib/invoicePdf';
import { uploadInvoicePdfToDrive } from './lib/invoiceDriveClient';
import { savePspoFavorites, subscribePspoFavorites } from './lib/pspoService';
import { MoodStatusPanel } from './components/MoodStatusPanel';
import {
  MAX_MOOD_HISTORY,
  getMoodImagePath,
  getMoodOption,
  isMoodEntryActive,
  loadLocalMoodStatus,
  saveMoodStatusState,
  subscribeMoodStatus,
  type MoodId,
  type MoodStatusState,
} from './lib/moodService';
import {
  deleteGeminiLiveHistorySession,
  saveGeminiLiveHistorySession,
  subscribeGeminiLiveHistory,
} from './lib/geminiHistoryService';
import {
  deleteMealLog,
  getTodayJstYmd,
  saveMealLog,
  shiftYmd,
  subscribeMealLogs,
  uploadMealPhoto,
} from './lib/mealService';
import type { MealLogRecord, MealPerson, MealTab } from './types/meal';
import type { GeminiLiveHistorySession } from './types/geminiHistory';
import type { ConsultingStudioState, ConsultingTab } from './types/consulting';
import type {
  InvoiceItemPreset,
  InvoiceParty,
  InvoicePdfRecord,
} from './types/invoice';
import type { PspoTab } from './types/pspo';
import type { TodoFilterStatus, TodoItem } from './types/todo';
import type { WishlistFilterStatus, WishlistItem } from './types/wishlist';

const MODULE_PATHS: Record<AppModuleId, string> = {
  welcome: '/',
  accounting: '/accounting',
  invoice: '/invoice',
  todo: '/todo',
  wishlist: '/wishlist',
  shared_space: '/shared',
  calendar: '/calendar',
  album: '/album',
  messages: '/messages',
  meals: '/meals',
  consulting: '/consulting',
  guide: '/guide',
  pspo: '/pspo',
  gemini_history: '/gemini-history',
  passkey_hub: '/passkey',
};

function getModuleFromPathname(pathname: string): AppModuleId {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/accounting') return 'accounting';
  if (clean === '/invoice') return 'invoice';
  if (clean === '/todo') return 'todo';
  if (clean === '/wishlist') return 'wishlist';
  if (clean === '/shared') return 'shared_space';
  if (clean === '/calendar') return 'calendar';
  if (clean === '/album') return 'album';
  if (clean === '/messages') return 'messages';
  if (clean === '/meals') return 'meals';
  if (clean === '/consulting') return 'consulting';
  if (clean === '/guide') return 'guide';
  if (clean === '/pspo') return 'pspo';
  if (clean === '/gemini-history') return 'gemini_history';
  if (clean === '/passkey') return 'passkey_hub';
  return 'welcome';
}

const PARTNER_CONTACTS: Record<
  UserAvatarRole,
  {
    name: string;
    rawNumber: string;
    displayNumber: string;
    avatar: string;
    appleId?: string;
  }
> = {
  kazuhiro: {
    name: 'かずひろ',
    rawNumber: '09075498574',
    displayNumber: '090-7549-8574',
    avatar: '/avatar-kazuhiro.png',
    appleId: 'shinpyon@mac.com',
  },
  yu: {
    name: 'ゆう',
    rawNumber: '09059152911',
    displayNumber: '090-5915-2911',
    avatar: '/avatar-yu.png',
    appleId: 'naotomo0804@yahoo.co.jp',
  },
};

export function App() {
  const [activeModule, setActiveModule] = useState<AppModuleId>(() =>
    getModuleFromPathname(window.location.pathname)
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [pwaBannerDismissed, setPwaBannerDismissed] = useState(false);
  const [avatarRole, setAvatarRole] = useState<UserAvatarRole>('kazuhiro');
  const [companionEnabled, setCompanionEnabled] = useState<boolean>(true);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [moodStatus, setMoodStatus] = useState<MoodStatusState>(() => loadLocalMoodStatus());
  const [savingMood, setSavingMood] = useState(false);
  const [callModalOpen, setCallModalOpen] = useState(false);
  const [callTargetRole, setCallTargetRole] = useState<UserAvatarRole>('yu');
  const [callNumberCopied, setCallNumberCopied] = useState(false);
  const [findMyModalOpen, setFindMyModalOpen] = useState(false);
  const [findMyCopied, setFindMyCopied] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [geminiOpen, setGeminiOpen] = useState(false);
  const [updatingAppFromMenu, setUpdatingAppFromMenu] = useState(false);
  const [geminiHistory, setGeminiHistory] = useState<GeminiLiveHistorySession[]>([]);

  const copyCallNumber = async (rawNumber: string) => {
    try {
      await navigator.clipboard.writeText(rawNumber);
      setCallNumberCopied(true);
    } catch {
      setCallNumberCopied(false);
    }
  };

  const handleOpenCallModal = () => {
    const partner: UserAvatarRole = avatarRole === 'yu' ? 'kazuhiro' : 'yu';
    setCallTargetRole(partner);
    setCallModalOpen(true);
    void copyCallNumber(PARTNER_CONTACTS[partner].rawNumber);
  };

  const copyFindMyAppleId = async (appleId: string) => {
    try {
      await navigator.clipboard.writeText(appleId);
      setFindMyCopied(true);
    } catch {
      setFindMyCopied(false);
    }
  };

  const handleOpenFindMyModal = () => {
    const partner: UserAvatarRole = avatarRole === 'yu' ? 'kazuhiro' : 'yu';
    const appleId = PARTNER_CONTACTS[partner].appleId;
    setFindMyCopied(false);
    setFindMyModalOpen(true);
    if (appleId) {
      void copyFindMyAppleId(appleId);
    }
  };

  const appScrollRef = useRef<HTMLDivElement | null>(null);
  const [messagesScrollToken, setMessagesScrollToken] = useState(0);

  useEffect(() => {
    const el = appScrollRef.current;
    if (!el) return;
    setIsScrolled(el.scrollTop > 8);
  }, [activeModule]);

  const showPwaInstallPrompt = useMemo(() => {
    if (pwaBannerDismissed || typeof window === 'undefined') return false;
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (!isMobile) return false;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    return !isStandalone;
  }, [pwaBannerDismissed]);

  const navigateModule = (mod: AppModuleId) => {
    setActiveModule(mod);
    const targetPath = MODULE_PATHS[mod];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    if (mod === 'messages') {
      setMessagesScrollToken((prev) => prev + 1);
    } else {
      appScrollRef.current?.scrollTo({ top: 0 });
      window.scrollTo({ top: 0 });
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      setActiveModule(getModuleFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // 通知タップ時のディープリンク遷移（iOS PWA 向け：SW自動更新 + postMessage + Cache Storage フォールバック）
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    const applyNotificationUrl = (rawUrl: string) => {
      try {
        const parsed = new URL(rawUrl, window.location.origin);
        if (parsed.origin !== window.location.origin) return;
        const targetMod = getModuleFromPathname(parsed.pathname);
        setMenuOpen(false);
        setActiveModule(targetMod);
        const targetPath = MODULE_PATHS[targetMod];
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
        if (targetMod === 'messages') {
          setMessagesScrollToken((prev) => prev + 1);
        } else {
          appScrollRef.current?.scrollTo({ top: 0 });
          window.scrollTo({ top: 0 });
        }
      } catch {
        // ignore invalid URL
      }
    };

    const consumePendingNav = async () => {
      if (typeof caches === 'undefined') return;
      try {
        const cache = await caches.open('ky-core-notif-nav-v1');
        const res = await cache.match('/__ky_pending_nav');
        if (!res) return;
        await cache.delete('/__ky_pending_nav');
        const payload = (await res.json()) as { url?: string; at?: number };
        if (
          typeof payload?.url === 'string' &&
          typeof payload?.at === 'number' &&
          Date.now() - payload.at < 60_000
        ) {
          applyNotificationUrl(payload.url);
        }
      } catch {
        // ignore cache read errors
      }
    };

    // 最新の Service Worker を必ず取得して適用する
    void navigator.serviceWorker
      .register('/firebase-messaging-sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update())
      .catch(() => undefined);

    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | undefined;
      if (!data || data.type !== 'KY_NOTIFICATION_NAVIGATE' || typeof data.url !== 'string') {
        return;
      }
      void consumePendingNav();
      applyNotificationUrl(data.url);
    };

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        void consumePendingNav();
      }
    };

    void consumePendingNav();
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);
    window.addEventListener('pageshow', handleResume);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('pageshow', handleResume);
    };
  }, []);

  // PWA再起動・フォアグラウンド復帰時にサーバー上の最新ビルドを自動検知して更新する
  useEffect(() => {
    const runCheck = () => {
      void checkForNewAppVersion();
    };
    runCheck();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runCheck();
      }
    };
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        runCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('focus', runCheck);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('focus', runCheck);
    };
  }, []);

  useEffect(() => {
    const meta = APP_MODULES.find((m) => m.id === activeModule);
    document.title = meta
      ? `${meta.name} | かずひろ＆ゆうアプリ`
      : 'かずひろ＆ゆうアプリ';
  }, [activeModule]);

  useEffect(() => {
    if (activeModule === 'meals' && avatarRole !== 'kazuhiro') {
      setMealScanOpen(false);
      setActiveModule('welcome');
      if (window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/');
      }
    }
  }, [activeModule, avatarRole]);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isFirebaseConfigured || !auth);
  const [yuPasskeyVerified, setYuPasskeyVerified] = useState(false);
  const [yuPasskeyChecking, setYuPasskeyChecking] = useState(false);

  const [activeTab, setActiveTab] = useState<AccountingTab>('home');
  const [scanOpen, setScanOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TransactionRecord | null>(null);
  const [listFilter, setListFilter] = useState<TransactionFilter>('all');

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1-12

  const [records, setRecords] = useState<TransactionRecord[]>(
    isFirebaseConfigured ? [] : PREVIEW_TRANSACTIONS
  );
  const [settings, setSettings] = useState<AccountingSettings>(DEFAULT_SETTINGS);

  const [todos, setTodos] = useState<TodoItem[]>(
    isFirebaseConfigured ? [] : PREVIEW_TODOS
  );
  const [todoStatusFilter, setTodoStatusFilter] = useState<TodoFilterStatus>('active');
  const [todoAssigneeFilter, setTodoAssigneeFilter] = useState<AssigneeFilter>('all');
  const [todoModalOpen, setTodoModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);

  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [wishlistStatusFilter, setWishlistStatusFilter] = useState<WishlistFilterStatus>('want');
  const [wishlistAuthorFilter, setWishlistAuthorFilter] = useState<WishlistAuthorFilter>('all');
  const [wishlistModalOpen, setWishlistModalOpen] = useState(false);
  const [editingWishlistItem, setEditingWishlistItem] = useState<WishlistItem | null>(null);

  const [sharedItems, setSharedItems] = useState<SharedSpaceItem[]>([]);
  const [sharedGroups, setSharedGroups] = useState<SharedGroup[]>([]);
  const [sharedTypeFilter, setSharedTypeFilter] = useState<SharedItemFilterType>('all');
  const [sharedAuthorFilter, setSharedAuthorFilter] = useState<SharedAuthorFilter>('all');
  const [sharedGroupFilter, setSharedGroupFilter] = useState<string>('all');
  const [sharedModalOpen, setSharedModalOpen] = useState(false);
  const [editingSharedItem, setEditingSharedItem] = useState<SharedSpaceItem | null>(null);

  const [guideCategory, setGuideCategory] = useState<GuideCategory>('all');
  const [pspoTab, setPspoTab] = useState<PspoTab>('map');
  const [pspoFavorites, setPspoFavorites] = useState<string[]>([]);
  const [pspoInitialStoreId, setPspoInitialStoreId] = useState<string | null>(null);
  const [pspoInitialKeyword, setPspoInitialKeyword] = useState<string | null>(null);
  const [pspoInitialOpenDetail, setPspoInitialOpenDetail] = useState(false);

  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1);
  const [calSelectedDate, setCalSelectedDate] = useState(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });
  const [calendars, setCalendars] = useState<ICloudCalendar[]>([]);
  const [visibleCalendarUrls, setVisibleCalendarUrls] = useState<string[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [editingCalendarEvent, setEditingCalendarEvent] = useState<CalendarEvent | null>(null);
  const [calendarViewMode, setCalendarViewMode] = useState<CalendarViewMode>('month');

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [albumFilter, setAlbumFilter] = useState<AlbumFilter>('all');
  const [albumUploadOpen, setAlbumUploadOpen] = useState(false);
  const [albumTargetEvent, setAlbumTargetEvent] = useState<CalendarEvent | null>(null);

  const [invoiceTab, setInvoiceTab] = useState<InvoiceTab>('editor');
  const [invoiceParties, setInvoiceParties] = useState<InvoiceParty[]>([]);
  const [invoiceItemPresets, setInvoiceItemPresets] = useState<InvoiceItemPreset[]>([]);
  const [invoiceHistory, setInvoiceHistory] = useState<InvoicePdfRecord[]>([]);
  const [exportingInvoicePdf, setExportingInvoicePdf] = useState(false);
  const [invoicePdfStatus, setInvoicePdfStatus] = useState<string | null>(null);
  const [invoiceInitialDraft, setInvoiceInitialDraft] = useState<{
    issueDate?: string;
    subject?: string;
    recipientId?: string;
    senderId?: string;
    itemName?: string;
    unit?: number;
    amount?: number;
    remarks?: string;
  } | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLogRecord[]>([]);
  const [mealTab, setMealTab] = useState<MealTab>('logs');
  const [mealSelectedDate, setMealSelectedDate] = useState<string>(() => getTodayJstYmd());
  const [mealSelectedPerson, setMealSelectedPerson] = useState<MealPerson>('kazuhiro');
  const [mealScanOpen, setMealScanOpen] = useState(false);
  const [editingMealLog, setEditingMealLog] = useState<MealLogRecord | null>(null);
  const [consultingState, setConsultingState] = useState<ConsultingStudioState>(() =>
    createEmptyConsultingState()
  );
  const [consultingTab, setConsultingTab] = useState<ConsultingTab>('coaching');
  const [consultingSavingState, setConsultingSavingState] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('saved');
  const consultingSaveTimerRef = useRef<number | null>(null);
  const [notificationSettings, setNotificationSettings] =
    useState<MessageNotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [lastSeenModules, setLastSeenModules] = useState<LastSeenModules>({});
  const [lastSeenReady, setLastSeenReady] = useState(false);
  const [moduleActivity, setModuleActivity] = useState<ModuleActivityMap>({});
  const lastSeenMsgIdRef = useRef<string | null>(null);
  const messagesInitializedRef = useRef(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const inferred = inferRoleFromUser(user);
      if (inferred) {
        setAvatarRole(inferred);
        setMealSelectedPerson(inferred);
      }
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    if (!authUser) {
      setYuPasskeyVerified(false);
      setYuPasskeyChecking(false);
      setRecords([]);
      setSettings(DEFAULT_SETTINGS);
      setTodos([]);
      setWishlistItems([]);
      setSharedItems([]);
      setSharedGroups([]);
      setPhotos([]);
      setMessages([]);
      setMealLogs([]);
      setPspoFavorites([]);
      setInvoiceHistory([]);
      setCompanionEnabled(true);
      setLastSeenModules({});
      setLastSeenReady(false);
      setModuleActivity({});
      setNotificationSettings(DEFAULT_NOTIFICATION_SETTINGS);
      messagesInitializedRef.current = false;
      lastSeenMsgIdRef.current = null;
      return;
    }
    let cancelled = false;
    const syncRole = inferRoleFromUser(authUser);

    const resolvePasskeyGate = async (role: UserAvatarRole) => {
      if (cancelled) return;
      if (role !== 'yu') {
        setYuPasskeyVerified(true);
        setYuPasskeyChecking(false);
        return;
      }
      try {
        const sessionOk =
          window.sessionStorage.getItem(`ky_yu_passkey_verified_${authUser.uid}`) === '1';
        if (sessionOk) {
          if (!cancelled) setYuPasskeyVerified(true);
        } else {
          const tokenRes = await authUser.getIdTokenResult();
          const isPasskeySignIn = tokenRes.signInProvider === 'custom';
          if (isPasskeySignIn) {
            window.sessionStorage.setItem(`ky_yu_passkey_verified_${authUser.uid}`, '1');
          }
          if (!cancelled) setYuPasskeyVerified(isPasskeySignIn);
        }
      } catch {
        if (!cancelled) setYuPasskeyVerified(false);
      } finally {
        if (!cancelled) setYuPasskeyChecking(false);
      }
    };

    if (syncRole) {
      setAvatarRole(syncRole);
      setYuPasskeyChecking(false);
      void resolvePasskeyGate(syncRole);
    } else {
      setYuPasskeyChecking(true);
    }

    void fetchUserAvatarRole(authUser).then(async (loadedAvatarRole) => {
      if (cancelled) return;
      setAvatarRole(loadedAvatarRole);
      if (!syncRole) {
        await resolvePasskeyGate(loadedAvatarRole);
      }
    });
    void fetchCompanionEnabled(authUser.uid).then((enabled) => {
      if (!cancelled) {
        setCompanionEnabled(enabled);
      }
    });
    void fetchLastSeenModules(authUser.uid).then((loadedSeen) => {
      if (!cancelled) {
        const nowTs = Date.now();
        setLastSeenModules({ ...loadedSeen, [activeModule]: nowTs });
        setLastSeenReady(true);
        void saveLastSeenModule(authUser.uid, activeModule, nowTs);
      }
    });
    void (async () => {
      try {
        const [loadedRecords, loadedSettings, loadedNotifSettings] =
          await Promise.all([
            fetchTransactions(),
            fetchSettings(),
            fetchNotificationSettings(authUser.uid),
          ]);
        if (!cancelled) {
          setRecords(loadedRecords);
          setSettings(loadedSettings);
          setNotificationSettings(loadedNotifSettings);
        }
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          void registerPushToken(authUser.uid, false);
        }
      } catch (err) {
        console.error('Firestore load error:', err);
      }
    })();

    const unsubscribeTodos = subscribeTodos((items) => {
      setTodos(items);
    });
    const unsubscribeWishlist = subscribeWishlist((items) => {
      setWishlistItems(items);
    });
    const unsubscribeSharedItems = subscribeSharedItems((items) => {
      setSharedItems(items);
    });
    const unsubscribeSharedGroups = subscribeSharedGroups((groups) => {
      setSharedGroups(groups);
    });
    const deletingPhotoIds = new Set<string>();
    const deletingMsgIds = new Set<string>();

    const unsubscribePhotos = subscribePhotos((items) => {
      const now = Date.now();
      const active: PhotoItem[] = [];
      for (const item of items) {
        if (item.expiresAt && item.expiresAt <= now) {
          if (!deletingPhotoIds.has(item.id)) {
            deletingPhotoIds.add(item.id);
            void deletePhoto(item).catch(() => deletingPhotoIds.delete(item.id));
          }
        } else {
          active.push(item);
        }
      }
      setPhotos(active);
    });
    const unsubscribeActivity = subscribeModuleActivity((activity) => {
      setModuleActivity(activity);
    });
    const unsubscribeConsulting = subscribeConsultingState((next) => {
      setConsultingState(next);
      setConsultingSavingState('saved');
    });
    void seedInvoicePartiesIfNeeded();
    const unsubscribeInvoiceParties = subscribeInvoiceParties((items) => {
      setInvoiceParties(items);
    });
    const unsubscribeInvoicePresets = subscribeInvoiceItemPresets((items) => {
      setInvoiceItemPresets(items);
    });
    const unsubscribeInvoiceHistory = subscribeInvoiceHistory((items) => {
      setInvoiceHistory(items);
    });
    const unsubscribePspoFavorites = subscribePspoFavorites(authUser.uid, (favs) => {
      setPspoFavorites(favs);
    });
    const unsubscribeGeminiHistory = subscribeGeminiLiveHistory((items) => {
      setGeminiHistory(items);
    });
    const unsubscribeMoodStatus = subscribeMoodStatus((next) => {
      setMoodStatus(next);
    });
    const unsubscribeMealLogs = subscribeMealLogs((items) => {
      setMealLogs(items);
    });
    const unsubscribeMessages = subscribeMessages((items) => {
      const now = Date.now();
      const active: ChatMessage[] = [];
      for (const item of items) {
        if (item.expiresAt && item.expiresAt <= now) {
          if (!deletingMsgIds.has(item.id)) {
            deletingMsgIds.add(item.id);
            void deleteMessage(item).catch(() => deletingMsgIds.delete(item.id));
          }
        } else {
          active.push(item);
        }
      }
      setMessages(active);
      const latest = active[active.length - 1];
      if (!messagesInitializedRef.current) {
        messagesInitializedRef.current = true;
        lastSeenMsgIdRef.current = latest?.id || null;
        return;
      }
      if (latest && latest.id !== lastSeenMsgIdRef.current) {
        lastSeenMsgIdRef.current = latest.id;
      }
    });
    return () => {
      cancelled = true;
      if (unsubscribeTodos) unsubscribeTodos();
      if (unsubscribeWishlist) unsubscribeWishlist();
      if (unsubscribeSharedItems) unsubscribeSharedItems();
      if (unsubscribeSharedGroups) unsubscribeSharedGroups();
      if (unsubscribePhotos) unsubscribePhotos();
      if (unsubscribeActivity) unsubscribeActivity();
      if (unsubscribeConsulting) unsubscribeConsulting();
      if (unsubscribeInvoiceParties) unsubscribeInvoiceParties();
      if (unsubscribeInvoicePresets) unsubscribeInvoicePresets();
      if (unsubscribeInvoiceHistory) unsubscribeInvoiceHistory();
      if (unsubscribePspoFavorites) unsubscribePspoFavorites();
      if (unsubscribeGeminiHistory) unsubscribeGeminiHistory();
      if (unsubscribeMoodStatus) unsubscribeMoodStatus();
      if (unsubscribeMealLogs) unsubscribeMealLogs();
      if (unsubscribeMessages) unsubscribeMessages();
    };
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setPhotos((prev) => {
        const expired = prev.filter((p) => p.expiresAt && p.expiresAt <= now);
        if (expired.length === 0) return prev;
        expired.forEach((p) => void deletePhoto(p));
        return prev.filter((p) => !p.expiresAt || p.expiresAt > now);
      });
      setMessages((prev) => {
        const expired = prev.filter((m) => m.expiresAt && m.expiresAt <= now);
        if (expired.length === 0) return prev;
        expired.forEach((m) => void deleteMessage(m));
        return prev.filter((m) => !m.expiresAt || m.expiresAt > now);
      });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [authUser]);

  useEffect(() => {
    if (!authUser || !lastSeenReady) return;
    const nowTs = Date.now();
    setLastSeenModules((prev) => ({ ...prev, [activeModule]: nowTs }));
    void saveLastSeenModule(authUser.uid, activeModule, nowTs);
  }, [activeModule, authUser, lastSeenReady]);

  const moduleBadges = useMemo<Partial<Record<AppModuleId, string>>>(() => {
    if (!authUser || !lastSeenReady) return {};
    const badges: Partial<Record<AppModuleId, string>> = {};
    const myUid = authUser.uid;
    const myEmail = authUser.email || '';

    const seen = (mod: AppModuleId) => lastSeenModules[mod] ?? 0;

    if (activeModule !== 'todo') {
      const count = todos.filter(
        (t) => t.createdAt > seen('todo') && t.createdBy !== avatarRole
      ).length;
      if (count > 0) badges.todo = String(count);
    }

    if (activeModule !== 'wishlist') {
      const count = wishlistItems.filter(
        (w) => w.createdAt > seen('wishlist') && w.addedBy !== avatarRole
      ).length;
      if (count > 0) {
        badges.wishlist = String(count);
      } else {
        const act = moduleActivity.wishlist;
        if (act && act.updatedAt > seen('wishlist') && act.actorUid !== myUid) {
          badges.wishlist = 'NEW';
        }
      }
    }

    if (activeModule !== 'shared_space') {
      const count = sharedItems.filter(
        (s) => s.createdAt > seen('shared_space') && s.addedBy !== avatarRole
      ).length;
      if (count > 0) {
        badges.shared_space = String(count);
      } else {
        const act = moduleActivity.shared_space;
        if (act && act.updatedAt > seen('shared_space') && act.actorUid !== myUid) {
          badges.shared_space = 'NEW';
        }
      }
    }

    if (activeModule !== 'album') {
      const count = photos.filter(
        (p) =>
          p.createdAt > seen('album') &&
          p.uploadedBy !== myEmail &&
          p.uploadedBy !== myUid
      ).length;
      if (count > 0) badges.album = String(count);
    }

    if (activeModule !== 'messages') {
      const count = messages.filter(
        (m) => m.createdAt > seen('messages') && m.senderUid !== myUid
      ).length;
      if (count > 0) badges.messages = String(count);
    }

    if (activeModule !== 'calendar') {
      const act = moduleActivity.calendar;
      if (act && act.updatedAt > seen('calendar') && act.actorUid !== myUid) {
        badges.calendar = 'NEW';
      }
    }

    if (activeModule !== 'accounting') {
      const act = moduleActivity.accounting;
      if (act && act.updatedAt > seen('accounting') && act.actorUid !== myUid) {
        badges.accounting = 'NEW';
      }
    }

    return badges;
  }, [
    authUser,
    lastSeenReady,
    lastSeenModules,
    activeModule,
    todos,
    wishlistItems,
    sharedItems,
    photos,
    messages,
    moduleActivity,
    avatarRole,
  ]);

  const totalUnreadBadges = useMemo(
    () =>
      Object.values(moduleBadges).reduce((sum, val) => {
        const n = Number(val);
        return sum + (Number.isFinite(n) && n > 0 ? n : 1);
      }, 0),
    [moduleBadges]
  );

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const monthLabel = `${year}年${month}月`;

  const monthRecords = useMemo(
    () => records.filter((r) => r.date.startsWith(monthKey)),
    [records, monthKey]
  );

  const pendingCount = useMemo(
    () => monthRecords.filter((r) => r.status === 'pending').length,
    [monthRecords]
  );

  const handlePrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleSaveRecord = async (record: TransactionRecord, receiptFile?: File) => {
    let finalRecord = record;
    if (receiptFile && isFirebaseConfigured) {
      const uploaded = await uploadReceiptImage(receiptFile, record.id);
      if (uploaded) {
        finalRecord = {
          ...record,
          receiptUrl: uploaded.url,
          receiptPath: uploaded.path,
        };
      }
    }
    await saveTransaction(finalRecord);
    if (authUser) {
      void recordModuleActivity('accounting', authUser.uid);
    }
    setRecords((prev) => [finalRecord, ...prev]);
    const [rYear, rMonth] = finalRecord.date.split('-').map(Number);
    if (rYear && rMonth) {
      setYear(rYear);
      setMonth(rMonth);
    }
  };

  const handleUpdateRecord = async (record: TransactionRecord, receiptFile?: File) => {
    let finalRecord = record;
    if (receiptFile && isFirebaseConfigured) {
      const uploaded = await uploadReceiptImage(receiptFile, record.id);
      if (uploaded) {
        finalRecord = {
          ...record,
          receiptUrl: uploaded.url,
          receiptPath: uploaded.path,
        };
      }
    }
    await saveTransaction(finalRecord);
    if (authUser) {
      void recordModuleActivity('accounting', authUser.uid);
    }
    setRecords((prev) =>
      prev.map((r) => (r.id === finalRecord.id ? finalRecord : r))
    );
  };

  const handleConfirmRecord = async (id: string) => {
    await updateTransaction(id, { status: 'confirmed' });
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'confirmed', updatedAt: Date.now() } : r))
    );
  };

  const handleVoidRecord = async (id: string) => {
    await updateTransaction(id, { status: 'void' });
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'void', updatedAt: Date.now() } : r))
    );
  };

  const handleUpdateSettings = async (next: AccountingSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const handleSelectTab = (tab: AccountingTab) => {
    if (tab === 'scan') {
      setEditingRecord(null);
      setScanOpen(true);
      return;
    }
    setActiveTab(tab);
  };

  const activeTodoCount = useMemo(
    () => todos.filter((t) => !t.completed).length,
    [todos]
  );

  const actorDisplayName =
    authUser?.displayName || (avatarRole === 'yu' ? 'ゆう' : 'かずひろ');

  const notifyPartner = (title: string, body: string) => {
    if (!authUser) return;
    void triggerPushNotify(authUser, title, body);
  };

  const handleSaveTodo = async (item: TodoItem) => {
    const exists = todos.some((t) => t.id === item.id);
    if (isFirebaseConfigured) {
      if (exists) {
        await updateTodo(item.id, item);
      } else {
        await saveTodo(item);
        notifyPartner(
          'ふたりToDoに追加',
          `${actorDisplayName}が「${item.title}」を追加しました`
        );
      }
      return;
    }
    setTodos((prev) =>
      exists ? prev.map((t) => (t.id === item.id ? item : t)) : [item, ...prev]
    );
  };

  const handleToggleTodo = async (item: TodoItem) => {
    const nextCompleted = !item.completed;
    const now = Date.now();
    if (isFirebaseConfigured) {
      await updateTodo(item.id, {
        completed: nextCompleted,
        completedAt: nextCompleted ? now : undefined,
      });
      if (nextCompleted) {
        notifyPartner(
          'ふたりToDo完了',
          `${actorDisplayName}が「${item.title}」を完了にしました`
        );
      }
      return;
    }
    setTodos((prev) =>
      prev.map((t) =>
        t.id === item.id
          ? {
              ...t,
              completed: nextCompleted,
              completedAt: nextCompleted ? now : undefined,
              updatedAt: now,
            }
          : t
      )
    );
  };

  const handleDeleteTodo = async (id: string) => {
    if (isFirebaseConfigured) {
      await deleteTodo(id);
      return;
    }
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const wantWishlistCount = useMemo(
    () => wishlistItems.filter((w) => !w.achieved).length,
    [wishlistItems]
  );

  const handleSaveWishlist = async (item: WishlistItem) => {
    const exists = wishlistItems.some((w) => w.id === item.id);
    if (isFirebaseConfigured) {
      if (exists) {
        await updateWishlistItem(item.id, item);
      } else {
        await saveWishlistItem(item);
        if (authUser) {
          void recordModuleActivity('wishlist', authUser.uid);
        }
        const addLabel =
          item.ticketType === 'reward'
            ? '🎁 ご褒美チケットを追加'
            : item.ticketType === 'request'
              ? '🎟️ おねだりチケットを追加'
              : 'ウィッシュリストに追加';
        notifyPartner(
          addLabel,
          `${actorDisplayName}が「${item.title}」を追加しました`
        );
      }
      return;
    }
    setWishlistItems((prev) =>
      exists ? prev.map((w) => (w.id === item.id ? item : w)) : [item, ...prev]
    );
  };

  const handleToggleWishlist = async (item: WishlistItem) => {
    const nextAchieved = !item.achieved;
    const now = Date.now();
    if (isFirebaseConfigured) {
      await updateWishlistItem(item.id, {
        achieved: nextAchieved,
        achievedAt: nextAchieved ? now : undefined,
      });
      if (nextAchieved) {
        const doneTitle =
          item.ticketType === 'reward'
            ? '🎁 ご褒美チケットを使いました！'
            : item.ticketType === 'request'
              ? '🎟️ おねだりチケットを使いました！'
              : 'ウィッシュが叶いました！✨';
        const doneBody = item.ticketType
          ? `${actorDisplayName}が「${item.title}」のチケットを使用しました`
          : `${actorDisplayName}が「${item.title}」を叶ったにしました`;
        notifyPartner(doneTitle, doneBody);
      }
      return;
    }
    setWishlistItems((prev) =>
      prev.map((w) =>
        w.id === item.id
          ? {
              ...w,
              achieved: nextAchieved,
              achievedAt: nextAchieved ? now : undefined,
              updatedAt: now,
            }
          : w
      )
    );
  };

  const handleDeleteWishlist = async (id: string) => {
    if (isFirebaseConfigured) {
      await deleteWishlistItem(id);
      return;
    }
    setWishlistItems((prev) => prev.filter((w) => w.id !== id));
  };

  const handleCreateSharedGroup = async (name: string): Promise<SharedGroup> => {
    const group: SharedGroup = {
      id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      createdAt: Date.now(),
    };
    if (isFirebaseConfigured) {
      await saveSharedGroup(group);
    } else {
      setSharedGroups((prev) => [...prev, group]);
    }
    return group;
  };

  const handleDeleteSharedGroup = async (id: string) => {
    if (sharedGroupFilter === id) {
      setSharedGroupFilter('all');
    }
    if (isFirebaseConfigured) {
      await deleteSharedGroup(id);
      return;
    }
    setSharedGroups((prev) => prev.filter((g) => g.id !== id));
  };

  const handleSaveSharedItem = async (item: SharedSpaceItem, isNew: boolean) => {
    if (isFirebaseConfigured) {
      if (isNew) {
        await saveSharedItem(item);
        if (authUser) {
          void recordModuleActivity('shared_space', authUser.uid);
        }
        notifyPartner(
          '共有スペースに追加',
          `${actorDisplayName}が「${item.title}」を共有しました`
        );
      } else {
        await updateSharedItem(item.id, item);
      }
      return;
    }
    setSharedItems((prev) =>
      isNew ? [item, ...prev] : prev.map((s) => (s.id === item.id ? item : s))
    );
  };

  const handleDeleteSharedItem = async (item: SharedSpaceItem) => {
    if (isFirebaseConfigured) {
      await deleteSharedItem(item);
      return;
    }
    setSharedItems((prev) => prev.filter((s) => s.id !== item.id));
  };

  const refreshCalendarEvents = useCallback(
    async (targetCalendars: ICloudCalendar[], y: number, m: number) => {
      if (!authUser) return;
      if (targetCalendars.length === 0) {
        setCalendarEvents([]);
        return;
      }
      setCalendarLoading(true);
      setCalendarError(null);
      try {
        const results = await Promise.allSettled(
          targetCalendars.map(async (cal) => {
            const evs = await fetchICloudEvents(authUser, cal.url, y, m);
            return evs.map((ev) => ({
              ...ev,
              calendarUrl: cal.url,
              calendarColor: cal.color,
              calendarName: cal.name,
            }));
          })
        );

        const perCalEvents: CalendarEvent[][] = [];
        const errors: string[] = [];
        results.forEach((res, idx) => {
          if (res.status === 'fulfilled') {
            perCalEvents.push(res.value);
          } else {
            const calName = targetCalendars[idx]?.name || 'カレンダー';
            const msg =
              res.reason instanceof Error
                ? res.reason.message
                : '予定の取得に失敗しました';
            errors.push(`${calName}: ${msg}`);
          }
        });

        const merged = perCalEvents.flat().sort((a, b) => {
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
          return (a.startTime || '').localeCompare(b.startTime || '');
        });
        setCalendarEvents(merged);

        if (errors.length > 0) {
          setCalendarError(errors.join(' / '));
        }
      } catch (err) {
        setCalendarError(
          err instanceof Error ? err.message : 'カレンダーの予定取得に失敗しました。'
        );
      } finally {
        setCalendarLoading(false);
      }
    },
    [authUser]
  );

  useEffect(() => {
    if (!isFirebaseConfigured || !authUser || activeModule !== 'calendar') return;
    if (calendars.length > 0) return;

    let cancelled = false;
    setCalendarLoading(true);
    setCalendarError(null);
    void (async () => {
      try {
        const list = await fetchICloudCalendars(authUser);
        if (cancelled) return;
        setCalendars(list);
        if (list.length > 0) {
          setVisibleCalendarUrls(list.map((c) => c.url));
        }
      } catch (err) {
        if (!cancelled) {
          setCalendarError(
            err instanceof Error ? err.message : 'iCloud カレンダーの読み込みに失敗しました。'
          );
        }
      } finally {
        if (!cancelled) setCalendarLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authUser, activeModule, calendars.length]);

  useEffect(() => {
    if (!isFirebaseConfigured || !authUser || activeModule !== 'calendar') return;
    if (calendars.length === 0) return;
    void refreshCalendarEvents(calendars, calYear, calMonth);
  }, [authUser, activeModule, calendars, calYear, calMonth, refreshCalendarEvents]);

  const handleRefreshCalendar = useCallback(async () => {
    if (!authUser || calendarLoading) return;
    if (calendars.length === 0) {
      setCalendarLoading(true);
      setCalendarError(null);
      try {
        const list = await fetchICloudCalendars(authUser);
        setCalendars(list);
        if (list.length > 0) {
          setVisibleCalendarUrls(list.map((c) => c.url));
          await refreshCalendarEvents(list, calYear, calMonth);
        }
      } catch (err) {
        setCalendarError(
          err instanceof Error ? err.message : 'iCloud カレンダーの読み込みに失敗しました。'
        );
      } finally {
        setCalendarLoading(false);
      }
      return;
    }
    await refreshCalendarEvents(calendars, calYear, calMonth);
  }, [authUser, calendarLoading, calendars, calYear, calMonth, refreshCalendarEvents]);

  const handleToggleCalendar = (url: string) => {
    setVisibleCalendarUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const visibleCalendarEvents = useMemo(
    () =>
      calendarEvents.filter(
        (ev) => !ev.calendarUrl || visibleCalendarUrls.includes(ev.calendarUrl)
      ),
    [calendarEvents, visibleCalendarUrls]
  );

  const defaultCreateCalendarUrl = useMemo(() => {
    const preferred = calendars.find((c) => /和宏[＆&]裕子/.test(c.name));
    if (preferred && visibleCalendarUrls.includes(preferred.url)) {
      return preferred.url;
    }
    return visibleCalendarUrls[0] || preferred?.url || calendars[0]?.url || null;
  }, [calendars, visibleCalendarUrls]);

  const shiftSelectedWeek = (deltaDays: number) => {
    const [y, m, d] = calSelectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaDays);
    const ny = dt.getFullYear();
    const nm = dt.getMonth() + 1;
    const nd = dt.getDate();
    setCalSelectedDate(
      `${ny}-${String(nm).padStart(2, '0')}-${String(nd).padStart(2, '0')}`
    );
    setCalYear(ny);
    setCalMonth(nm);
  };

  const handleCalPrev = () => {
    if (calendarViewMode === 'week') {
      shiftSelectedWeek(-7);
      return;
    }
    const nextY = calMonth === 1 ? calYear - 1 : calYear;
    const nextM = calMonth === 1 ? 12 : calMonth - 1;
    setCalYear(nextY);
    setCalMonth(nextM);
    setCalSelectedDate(`${nextY}-${String(nextM).padStart(2, '0')}-01`);
  };

  const handleCalNext = () => {
    if (calendarViewMode === 'week') {
      shiftSelectedWeek(7);
      return;
    }
    const nextY = calMonth === 12 ? calYear + 1 : calYear;
    const nextM = calMonth === 12 ? 1 : calMonth + 1;
    setCalYear(nextY);
    setCalMonth(nextM);
    setCalSelectedDate(`${nextY}-${String(nextM).padStart(2, '0')}-01`);
  };

  const handleCreateCalendarEvent = async (payload: CreateCalendarEventPayload) => {
    if (!authUser) return;
    await createICloudEvent(authUser, payload);
    setVisibleCalendarUrls((prev) =>
      prev.includes(payload.calendarUrl) ? prev : [...prev, payload.calendarUrl]
    );
    notifyPartner(
      'カレンダーに予定を追加',
      `${actorDisplayName}が「${payload.title}」（${payload.date.replace(/-/g, '/')}）を追加しました`
    );
    void recordModuleActivity('calendar', authUser.uid);
    await refreshCalendarEvents(calendars, calYear, calMonth);
  };

  const handleUpdateCalendarEvent = async (payload: UpdateCalendarEventPayload) => {
    if (!authUser) return;
    const res = await updateICloudEvent(authUser, payload);
    const moved = Boolean(res.href && res.href !== payload.eventUrl);
    if (payload.calendarUrl) {
      setVisibleCalendarUrls((prev) =>
        prev.includes(payload.calendarUrl!) ? prev : [...prev, payload.calendarUrl!]
      );
    }
    notifyPartner(
      'カレンダーの予定を更新',
      `${actorDisplayName}が「${payload.title}」（${payload.date.replace(/-/g, '/')}）を更新しました`
    );
    void recordModuleActivity('calendar', authUser.uid);
    await refreshCalendarEvents(calendars, calYear, calMonth);
    if (moved) {
      setCalendarEvents((prev) => prev.filter((ev) => ev.href !== payload.eventUrl));
    }
  };

  const handleDeleteCalendarEvent = async (eventUrl: string) => {
    if (!authUser) return;
    await deleteICloudEvent(authUser, eventUrl);
    await refreshCalendarEvents(calendars, calYear, calMonth);
  };

  const handleUploadPhotos = async (params: {
    files: File[];
    takenDate: string;
    caption?: string;
    event?: CalendarEvent | null;
    expiresAt?: number;
  }) => {
    if (!authUser) return;
    await uploadAlbumPhotos({
      files: params.files,
      takenDate: params.takenDate,
      caption: params.caption,
      eventUid: params.event?.uid,
      eventTitle: params.event?.title,
      eventDate: params.event?.date,
      expiresAt: params.expiresAt,
      uploadedBy: authUser.email || authUser.uid,
    });
    notifyPartner(
      'アルバムに写真を追加',
      `${actorDisplayName}が${params.files.length}枚の写真を追加しました`
    );
  };

  const handleUpdatePhotoCaption = async (id: string, caption?: string) => {
    await updatePhoto(id, { caption });
  };

  const handleUpdatePhotoExpiresAt = async (id: string, expiresAt?: number) => {
    await updatePhoto(id, { expiresAt });
  };

  const handleDeletePhoto = async (item: PhotoItem) => {
    await deletePhoto(item);
  };

  const handleSendMessage = async (
    text: string,
    file?: File | null,
    gifUrl?: string,
    options?: { location?: MessageLocation; expiresAt?: number }
  ) => {
    if (!authUser) return;
    const email = authUser.email || '';
    const senderName = avatarRole === 'yu' ? 'ゆう' : 'かずひろ';
    await sendMessage({
      text,
      file,
      gifUrl,
      location: options?.location,
      expiresAt: options?.expiresAt,
      senderUid: authUser.uid,
      senderEmail: email,
      senderName,
    });
    void triggerPushNotify(
      authUser,
      senderName,
      options?.location
        ? '📍 いまここ！（現在地を送信しました）'
        : text.trim() ||
            (file ? `添付: ${file.name}` : gifUrl ? 'GIFスタンプを送信しました' : '新しいメッセージ')
    );
  };

  const handleDeleteMessage = async (msg: ChatMessage) => {
    await deleteMessage(msg);
  };

  const handleToggleReaction = async (msg: ChatMessage, emoji: string) => {
    if (!authUser) return;
    const currentReactors = Array.isArray(msg.reactions?.[emoji])
      ? msg.reactions![emoji]
      : [];
    const alreadyReacted = currentReactors.includes(authUser.uid);
    const shouldAdd = !alreadyReacted;

    await toggleMessageReaction(msg.id, emoji, authUser.uid, shouldAdd);

    if (shouldAdd && msg.senderUid !== authUser.uid) {
      const senderName = avatarRole === 'yu' ? 'ゆう' : 'かずひろ';
      const trimmedText = (msg.text || '').trim();
      const preview = trimmedText
        ? `「${trimmedText.slice(0, 24)}${trimmedText.length > 24 ? '…' : ''}」`
        : msg.attachment
          ? '添付ファイル'
          : msg.gifUrl
            ? 'GIF'
            : msg.location
              ? '現在地'
              : 'メッセージ';
      void triggerPushNotify(
        authUser,
        `${senderName}がリアクション`,
        `${preview} に ${emoji}`,
        '/messages'
      );
    }
  };

  const handleExecuteGeminiTask = async (draft: GeminiAppActionDraft) => {
    const now = Date.now();
    const actorEmail = authUser?.email || avatarRole;

    if (draft.action === 'delete_todo') {
      await handleDeleteTodo(draft.targetId);
      return;
    }

    if (draft.action === 'delete_calendar_event') {
      await handleDeleteCalendarEvent(draft.targetId);
      return;
    }

    if (draft.action === 'delete_wishlist_item') {
      await handleDeleteWishlist(draft.targetId);
      return;
    }

    if (draft.action === 'delete_transaction') {
      await handleVoidRecord(draft.targetId);
      return;
    }

    if (draft.action === 'add_todo') {
      const todoItem: TodoItem = {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        completed: false,
        assignee: draft.assignee,
        priority: draft.priority,
        dueDate: draft.dueDate,
        memo: draft.memo,
        createdBy: actorEmail,
        createdAt: now,
        updatedAt: now,
      };
      await handleSaveTodo(todoItem);
      return;
    }

    if (draft.action === 'add_calendar_event') {
      if (!defaultCreateCalendarUrl) {
        throw new Error(
          '書き込み先の iCloud カレンダーが見つかりません。カレンダー画面で接続設定を確認してください。'
        );
      }
      await handleCreateCalendarEvent({
        calendarUrl: defaultCreateCalendarUrl,
        title: draft.title.trim(),
        date: draft.date,
        allDay: draft.allDay,
        startTime: draft.allDay ? undefined : draft.startTime,
        endTime: draft.allDay ? undefined : draft.endTime,
        location: draft.location,
        memo: draft.memo,
      });
      return;
    }

    if (draft.action === 'add_wishlist_item') {
      const wishItem: WishlistItem = {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        achieved: false,
        addedBy: draft.addedBy,
        category: draft.category,
        priceEstimate: draft.priceEstimate,
        memo: draft.memo,
        createdAt: now,
        updatedAt: now,
      };
      await handleSaveWishlist(wishItem);
      return;
    }

    if (draft.action === 'add_transaction') {
      const txRecord: TransactionRecord = {
        id: crypto.randomUUID(),
        date: draft.date,
        type: draft.type,
        title: draft.title.trim(),
        amount: Math.round(draft.amount),
        taxRate: draft.taxRate,
        isQualifiedInvoice: false,
        categoryId: draft.categoryId,
        owner: draft.owner,
        paymentSource: draft.paymentSource,
        status: 'confirmed',
        memo: draft.memo,
        createdBy: actorEmail,
        createdAt: now,
        updatedAt: now,
      };
      await handleSaveRecord(txRecord);
      return;
    }

    if (draft.action === 'create_invoice') {
      const findOrCreateParty = async (rawName?: string): Promise<string | undefined> => {
        const cleaned = rawName?.replace(/[様さん]$/u, '').trim();
        if (!cleaned) return undefined;
        const norm = cleaned.toLowerCase().replace(/\s+/g, '');
        const existing = invoiceParties.find((p) => {
          const pn = p.name.toLowerCase().replace(/\s+/g, '');
          return pn === norm || pn.includes(norm) || norm.includes(pn);
        });
        if (existing) return existing.id;

        const created: InvoiceParty = {
          id: `inv_party_${now}_${crypto.randomUUID().slice(0, 6)}`,
          name: cleaned,
          honorific: '様',
          createdAt: now,
          updatedAt: now,
        };
        await saveInvoiceParty(created);
        return created.id;
      };

      const [senderId, recipientId] = await Promise.all([
        findOrCreateParty(draft.senderName),
        findOrCreateParty(draft.recipientName),
      ]);

      setInvoiceInitialDraft({
        issueDate: draft.issueDate,
        subject: draft.subject,
        senderId,
        recipientId,
        itemName: draft.itemName,
        unit: draft.unit,
        amount: draft.amount,
        remarks: draft.remarks,
      });
      setInvoiceTab('editor');
      setGeminiOpen(false);
      navigateModule('invoice');
    }
  };

  const handleSaveLiveHistory = async (session: GeminiLiveHistorySession) => {
    if (isFirebaseConfigured) {
      await saveGeminiLiveHistorySession(session);
      return;
    }
    setGeminiHistory((prev) => [session, ...prev]);
  };

  const handleDeleteLiveHistory = async (id: string) => {
    if (isFirebaseConfigured) {
      await deleteGeminiLiveHistorySession(id);
      return;
    }
    setGeminiHistory((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSaveMealLog = async (record: MealLogRecord, photoBlob: Blob | null) => {
    let nextRecord: MealLogRecord = record;
    if (photoBlob) {
      if (isFirebaseConfigured) {
        const uploaded = await uploadMealPhoto(photoBlob, record.id);
        if (uploaded) {
          nextRecord = {
            ...record,
            photoUrl: uploaded.url,
            photoPath: uploaded.path,
          };
        }
      } else {
        nextRecord = {
          ...record,
          photoUrl: URL.createObjectURL(photoBlob),
        };
      }
    }

    if (isFirebaseConfigured) {
      await saveMealLog(nextRecord);
      if (authUser?.uid) {
        void recordModuleActivity('meals', authUser.uid);
      }
      return;
    }

    setMealLogs((prev) => {
      const idx = prev.findIndex((item) => item.id === nextRecord.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextRecord;
        return copy;
      }
      return [nextRecord, ...prev];
    });
  };

  const handleDeleteMealLog = async (record: MealLogRecord) => {
    if (isFirebaseConfigured) {
      await deleteMealLog(record);
      return;
    }
    setMealLogs((prev) => prev.filter((item) => item.id !== record.id));
  };

  const handleSaveNotificationSettings = async (next: MessageNotificationSettings) => {
    if (!authUser) return;
    setNotificationSettings(next);
    await saveNotificationSettings(authUser.uid, next);
  };

  const handleChangeConsultingState = (next: ConsultingStudioState) => {
    setConsultingState(next);
    if (!isFirebaseConfigured || !authUser) return;
    setConsultingSavingState('saving');
    if (consultingSaveTimerRef.current) {
      window.clearTimeout(consultingSaveTimerRef.current);
    }
    consultingSaveTimerRef.current = window.setTimeout(() => {
      void saveConsultingState(next, authUser.uid)
        .then(() => {
          setConsultingSavingState('saved');
        })
        .catch(() => {
          setConsultingSavingState('error');
        });
    }, 500);
  };

  const handleSelectAvatarRole = async (role: UserAvatarRole) => {
    setAvatarRole(role);
    setAvatarModalOpen(false);
    if (authUser) {
      await saveUserAvatarRole(authUser.uid, role);
    }
  };

  const handleToggleCompanion = (enabled: boolean) => {
    setCompanionEnabled(enabled);
    if (authUser) {
      void saveCompanionEnabled(authUser.uid, enabled);
    }
  };

  const handleTogglePspoFavorite = (storeId: string) => {
    setPspoFavorites((prev) => {
      const next = prev.includes(storeId)
        ? prev.filter((id) => id !== storeId)
        : [...prev, storeId];
      if (isFirebaseConfigured && authUser) {
        void savePspoFavorites(authUser.uid, next);
      }
      return next;
    });
  };

  const handleDownloadInvoicePdf = async () => {
    if (exportingInvoicePdf) return;
    setExportingInvoicePdf(true);
    setInvoicePdfStatus('PDFを作成しています...');

    try {
      if (invoiceTab !== 'editor') {
        setInvoiceTab('editor');
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );
      }

      const sheetEl = document.getElementById('invoice-print-sheet');
      if (!sheetEl) {
        throw new Error('請求書シートが見つかりませんでした。');
      }

      const today = new Date();
      const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(today.getDate()).padStart(2, '0')}`;
      const issueDate = sheetEl.dataset.issueDate || ymd;
      const subject = sheetEl.dataset.subject || '請求書';
      const recipientName = sheetEl.dataset.recipientName || '';
      const senderName = sheetEl.dataset.senderName || '';
      const total = Number(sheetEl.dataset.total || '0') || 0;
      const dateCompact = issueDate.replace(/-/g, '');
      const isMochizuki =
        senderName.includes('望月真美') || senderName.includes('望月真実');
      const filename = isMochizuki
        ? `請求書 ${senderName}${recipientName ? `（${recipientName}）` : ''}${dateCompact}.pdf`
        : `請求書 ${senderName}${dateCompact}.pdf`;

      const blob = await generateInvoicePdfBlob(sheetEl);

      setInvoicePdfStatus('履歴に保存しています...');
      const recordId = `inv_pdf_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
      const saved = await saveInvoicePdfRecord({
        id: recordId,
        issueDate,
        subject,
        recipientName,
        senderName,
        total,
        filename,
        blob,
        createdBy: avatarRole,
      });

      setInvoiceHistory((prev) =>
        prev.some((item) => item.id === saved.id) ? prev : [saved, ...prev]
      );

      let driveSaved = false;
      let driveError: string | null = null;
      if (isFirebaseConfigured && authUser) {
        setInvoicePdfStatus('Googleドライブに保存しています...');
        const driveRes = await uploadInvoicePdfToDrive(authUser, filename, blob);
        driveSaved = driveRes.uploaded;
        if (!driveRes.uploaded && driveRes.error) {
          driveError = driveRes.error;
          console.error('[InvoiceDrive] upload failed:', driveRes.error);
        }
      }

      const doneMsg = driveSaved
        ? 'PDFを共有・履歴＆Googleドライブに保存しました'
        : driveError
          ? `履歴に保存しました（Drive保存失敗: ${driveError}）`
          : 'PDFを共有・履歴に保存しました';
      setInvoicePdfStatus(doneMsg);

      await deliverPdfBlob(blob, filename);

      if (!driveError) {
        window.setTimeout(() => {
          setInvoicePdfStatus((prev) => (prev === doneMsg ? null : prev));
        }, 3500);
      }
    } catch (err) {
      setInvoicePdfStatus(
        err instanceof Error ? err.message : 'PDFの作成に失敗しました。'
      );
      window.setTimeout(() => {
        setInvoicePdfStatus(null);
      }, 3500);
    } finally {
      setExportingInvoicePdf(false);
    }
  };

  const handleRenameInvoiceHistory = async (
    record: InvoicePdfRecord,
    nextFilename: string
  ) => {
    const trimmed = nextFilename.trim();
    if (!trimmed) return;
    const normalized = trimmed.toLowerCase().endsWith('.pdf')
      ? trimmed
      : `${trimmed}.pdf`;
    if (isFirebaseConfigured && authUser) {
      await updateInvoicePdfFilename(record.id, normalized);
      return;
    }
    setInvoiceHistory((prev) =>
      prev.map((item) =>
        item.id === record.id ? { ...item, filename: normalized } : item
      )
    );
  };

  const handleToggleInvoiceHistoryHidden = async (
    record: InvoicePdfRecord,
    hidden: boolean
  ) => {
    if (isFirebaseConfigured && authUser) {
      await setInvoicePdfHidden(record.id, hidden);
      return;
    }
    setInvoiceHistory((prev) =>
      prev.map((item) =>
        item.id === record.id
          ? { ...item, hiddenAt: hidden ? Date.now() : undefined }
          : item
      )
    );
  };

  const handleDeleteInvoiceHistory = async (record: InvoicePdfRecord) => {
    if (isFirebaseConfigured && authUser) {
      await deleteInvoicePdfRecord(record);
      return;
    }
    setInvoiceHistory((prev) => prev.filter((item) => item.id !== record.id));
  };

  const currentModuleMeta = APP_MODULES.find((m) => m.id === activeModule);
  const myMoodEntry = moodStatus.current[avatarRole];
  const myActiveMood = isMoodEntryActive(myMoodEntry) ? myMoodEntry : null;
  const myMoodOption = myActiveMood ? getMoodOption(myActiveMood.moodId) : undefined;

  const handleSelectMood = async (moodId: MoodId) => {
    if (savingMood) return;
    const option = getMoodOption(moodId);
    if (!option) return;
    setSavingMood(true);
    try {
      const now = Date.now();
      const entry = { role: avatarRole, moodId, updatedAt: now };
      const next: MoodStatusState = {
        current: {
          ...moodStatus.current,
          [avatarRole]: entry,
        },
        history: [entry, ...moodStatus.history].slice(0, MAX_MOOD_HISTORY),
      };
      setMoodStatus(next);
      await saveMoodStatusState(next);

      if (isFirebaseConfigured && authUser) {
        const senderName = avatarRole === 'yu' ? 'ゆう' : 'かずひろ';
        void triggerPushNotify(
          authUser,
          `${senderName}の今の気分`,
          `${senderName}が「${option.label} ${option.emoji}」になりました`,
          '/'
        );
      }
    } finally {
      setSavingMood(false);
    }
  };

  const handleClearMood = async () => {
    if (savingMood) return;
    setSavingMood(true);
    try {
      const nextCurrent = { ...moodStatus.current };
      delete nextCurrent[avatarRole];
      const next: MoodStatusState = {
        current: nextCurrent,
        history: moodStatus.history,
      };
      setMoodStatus(next);
      await saveMoodStatusState(next);
    } finally {
      setSavingMood(false);
    }
  };

  if (isFirebaseConfigured && !authReady) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-4xl items-center justify-center px-4 sm:px-6">
        <div className="liquid-glass rounded-3xl px-6 py-5 text-base font-bold text-slate-700">
          認証状態を確認中...
        </div>
      </div>
    );
  }

  if (isFirebaseConfigured && !authUser) {
    return <LoginView />;
  }

  if (isFirebaseConfigured && authUser && yuPasskeyChecking) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-4xl items-center justify-center px-4 sm:px-6">
        <div className="liquid-glass rounded-3xl px-6 py-5 text-base font-bold text-slate-700">
          認証状態を確認中...
        </div>
      </div>
    );
  }

  if (isFirebaseConfigured && authUser && avatarRole === 'yu' && !yuPasskeyVerified) {
    return (
      <YuPasskeyGateView
        user={authUser}
        onVerified={() => {
          try {
            window.sessionStorage.setItem(`ky_yu_passkey_verified_${authUser.uid}`, '1');
          } catch {
            // ignore
          }
          setYuPasskeyVerified(true);
        }}
      />
    );
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden print:h-auto print:overflow-visible">
      {/* ヘッダー（ハンバーガーメニュー・常時固定ヘッダー） */}
      <header
        className={`z-30 w-full shrink-0 transition-all duration-200 print:hidden ${
          isScrolled
            ? 'border-b border-white/75 bg-white/75 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.16)] backdrop-blur-xl'
            : 'bg-transparent'
        }`}
      >
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="機能メニューを開く"
            className="liquid-glass-pill relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-slate-900 active:scale-95"
          >
            <Menu className="h-6 w-6" />
            {totalUnreadBadges > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-extrabold text-white shadow">
                {totalUnreadBadges > 99 ? '99+' : totalUnreadBadges}
              </span>
            )}
          </button>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-slate-500">かずひろ＆ゆうアプリ</div>
            <h1 className="truncate text-xl font-black tracking-tight text-slate-900">
              {currentModuleMeta?.name}
            </h1>
          </div>
        </div>

        <div className="mr-12 flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleOpenFindMyModal}
            aria-label="「探す」アプリで自分の位置情報を共有"
            title="「探す」で位置情報を共有"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 shadow-xs transition active:scale-95"
          >
            <Radar className="h-5 w-5" />
          </button>
          {avatarRole === 'kazuhiro' && (
            <a
              href={`https://maps.apple.com/?daddr=${encodeURIComponent(
                '〒791-3134 愛媛県伊予郡松前町西古泉140-1'
              )}&dirflg=d`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Appleマップでルート案内（愛媛県伊予郡松前町西古泉140-1）"
              title="Appleマップでルート案内"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-600 shadow-xs transition active:scale-95"
            >
              <Navigation className="h-5 w-5" />
            </a>
          )}
          <button
            type="button"
            onClick={handleOpenCallModal}
            aria-label="パートナーに電話をかける"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pink-500/15 text-pink-600 shadow-xs transition active:scale-95"
          >
            <Phone className="h-5 w-5" />
          </button>

          {!isFirebaseConfigured ? (
            <button
              type="button"
              onClick={() => navigateModule('passkey_hub')}
              className="rounded-full bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-900"
            >
              プレビュー中
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              aria-label={
                myMoodOption
                  ? `ログイン中のユーザーアイコン（今の気分: ${myMoodOption.label}）`
                  : 'ログイン中のユーザーアイコン（今の気分を入力する）'
              }
              title={myMoodOption ? `今の気分: ${myMoodOption.label}` : 'タップして今の気分を入力'}
              className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white bg-white shadow-md transition active:scale-95 ${
                myMoodOption ? '' : 'animate-avatar-nudge ring-2 ring-pink-300/80'
              }`}
            >
              <img
                src={
                  myActiveMood
                    ? getMoodImagePath(avatarRole, myActiveMood.moodId)
                    : avatarRole === 'yu'
                      ? '/avatar-yu.png'
                      : '/avatar-kazuhiro.png'
                }
                alt={avatarRole === 'yu' ? '裕子' : '和宏'}
                className="h-full w-full rounded-full object-cover"
              />
              {myMoodOption && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-white text-[12px] leading-none shadow-sm"
                >
                  {myMoodOption.emoji}
                </span>
              )}
            </button>
          )}
        </div>
        </div>
      </header>

      <div
        ref={appScrollRef}
        onScroll={(e) => setIsScrolled(e.currentTarget.scrollTop > 8)}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain print:overflow-visible"
      >
      <div
        className={`mx-auto min-h-full w-full max-w-4xl px-4 pt-2 sm:px-6 print:min-h-0 print:max-w-none print:p-0 ${
          activeModule === 'messages'
            ? 'pb-[calc(5.75rem+env(safe-area-inset-bottom))]'
            : 'pb-[calc(9.5rem+env(safe-area-inset-bottom))]'
        }`}
      >

      {/* PWA（ホーム画面に追加）案内バナー：スマホの通常ブラウザ時のみ表示 */}
      {showPwaInstallPrompt && (
        <div className="mb-4 rounded-3xl border border-sky-200/80 bg-sky-500/10 p-4 backdrop-blur-md">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-800">
              <Share className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black text-slate-900">
                ホーム画面に追加してアプリとして使おう
              </div>
              <p className="mt-1 text-xs font-bold leading-relaxed text-slate-600">
                通知を受け取るために、下の共有ボタン（□に↑）から「ホーム画面に追加」して、追加されたアイコンから開いてね！
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPwaBannerDismissed(true)}
              aria-label="案内を閉じる"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-900/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* メインコンテンツ */}
      <main className="relative z-10">
        {activeModule === 'welcome' ? (
          <WelcomeView
            userRole={avatarRole}
            moduleBadges={moduleBadges}
            onNavigate={navigateModule}
            moodStatus={moodStatus}
            onOpenMoodModal={() => setAvatarModalOpen(true)}
          />
        ) : activeModule === 'accounting' ? (
          <>
            {activeTab === 'home' && (
              <HomeView
                monthLabel={monthLabel}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                records={monthRecords}
                mode={settings.mode}
                onOpenScan={() => {
                  setEditingRecord(null);
                  setScanOpen(true);
                }}
                onOpenPendingList={() => {
                  setListFilter('pending');
                  setActiveTab('list');
                }}
              />
            )}

            {activeTab === 'list' && (
              <TransactionsView
                monthLabel={monthLabel}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                records={monthRecords}
                settings={settings}
                filter={listFilter}
                onChangeFilter={setListFilter}
                onEditRecord={(rec) => {
                  setEditingRecord(rec);
                  setScanOpen(true);
                }}
                onConfirmRecord={handleConfirmRecord}
                onVoidRecord={handleVoidRecord}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                records={monthRecords}
                monthKey={monthKey}
                onUpdateSettings={handleUpdateSettings}
              />
            )}
          </>
        ) : activeModule === 'todo' ? (
          <TodoView
            items={todos}
            statusFilter={todoStatusFilter}
            onChangeStatusFilter={setTodoStatusFilter}
            assigneeFilter={todoAssigneeFilter}
            onChangeAssigneeFilter={setTodoAssigneeFilter}
            onToggleComplete={handleToggleTodo}
            onOpenAdd={() => {
              setEditingTodo(null);
              setTodoModalOpen(true);
            }}
            onOpenEdit={(item) => {
              setEditingTodo(item);
              setTodoModalOpen(true);
            }}
          />
        ) : activeModule === 'wishlist' ? (
          <WishlistView
            items={wishlistItems}
            statusFilter={wishlistStatusFilter}
            onChangeStatusFilter={setWishlistStatusFilter}
            authorFilter={wishlistAuthorFilter}
            onChangeAuthorFilter={setWishlistAuthorFilter}
            onToggleAchieved={handleToggleWishlist}
            onOpenAdd={() => {
              setEditingWishlistItem(null);
              setWishlistModalOpen(true);
            }}
            onOpenEdit={(item) => {
              setEditingWishlistItem(item);
              setWishlistModalOpen(true);
            }}
          />
        ) : activeModule === 'shared_space' ? (
          <SharedSpaceView
            items={sharedItems}
            groups={sharedGroups}
            typeFilter={sharedTypeFilter}
            authorFilter={sharedAuthorFilter}
            groupFilter={sharedGroupFilter}
            onChangeAuthorFilter={setSharedAuthorFilter}
            onChangeGroupFilter={setSharedGroupFilter}
            onCreateGroup={handleCreateSharedGroup}
            onDeleteGroup={handleDeleteSharedGroup}
            onOpenAdd={() => {
              setEditingSharedItem(null);
              setSharedModalOpen(true);
            }}
            onOpenEdit={(item) => {
              setEditingSharedItem(item);
              setSharedModalOpen(true);
            }}
          />
        ) : activeModule === 'calendar' ? (
          <CalendarView
            year={calYear}
            month={calMonth}
            selectedDate={calSelectedDate}
            onSelectDate={(ymd) => {
              setCalSelectedDate(ymd);
              const [y, m] = ymd.split('-').map(Number);
              if (y && m && (y !== calYear || m !== calMonth)) {
                setCalYear(y);
                setCalMonth(m);
              }
            }}
            viewMode={calendarViewMode}
            onChangeViewMode={setCalendarViewMode}
            onPrev={handleCalPrev}
            onNext={handleCalNext}
            calendars={calendars}
            visibleCalendarUrls={visibleCalendarUrls}
            onToggleCalendar={handleToggleCalendar}
            events={visibleCalendarEvents}
            loading={calendarLoading}
            error={calendarError}
            photos={photos}
            onOpenAddEventPhoto={(ev) => {
              setAlbumTargetEvent(ev);
              setAlbumUploadOpen(true);
            }}
            onEditEvent={(ev) => {
              setEditingCalendarEvent(ev);
              setCalendarModalOpen(true);
            }}
            onDeleteEvent={handleDeleteCalendarEvent}
          />
        ) : activeModule === 'album' ? (
          <AlbumView
            photos={photos}
            filter={albumFilter}
            onUpdateCaption={handleUpdatePhotoCaption}
            onUpdateExpiresAt={handleUpdatePhotoExpiresAt}
            onDeletePhoto={handleDeletePhoto}
            onOpenUpload={() => {
              setAlbumTargetEvent(null);
              setAlbumUploadOpen(true);
            }}
          />
        ) : activeModule === 'messages' ? (
          <MessagesView
            currentUid={authUser?.uid || ''}
            messages={messages}
            scrollToBottomTrigger={messagesScrollToken}
            onSendMessage={handleSendMessage}
            onDeleteMessage={handleDeleteMessage}
            onToggleReaction={handleToggleReaction}
          />
        ) : activeModule === 'meals' && avatarRole === 'kazuhiro' ? (
          <MealLogView
            activeTab={mealTab}
            onSelectTab={setMealTab}
            logs={mealLogs}
            selectedDate={mealSelectedDate}
            onSelectDate={setMealSelectedDate}
            selectedPerson={mealSelectedPerson}
            onSelectPerson={setMealSelectedPerson}
            onPrevDay={() => setMealSelectedDate((prev) => shiftYmd(prev, -1))}
            onNextDay={() => setMealSelectedDate((prev) => shiftYmd(prev, 1))}
            onToday={() => setMealSelectedDate(getTodayJstYmd())}
            onOpenScan={() => {
              setEditingMealLog(null);
              setMealScanOpen(true);
            }}
            onEditLog={(item) => {
              setEditingMealLog(item);
              setMealScanOpen(true);
            }}
          />
        ) : activeModule === 'consulting' ? (
          <ConsultingView
            tab={consultingTab}
            onSelectTab={setConsultingTab}
            state={consultingState}
            savingState={consultingSavingState}
            onChangeState={handleChangeConsultingState}
          />
        ) : activeModule === 'invoice' ? (
          <InvoiceView
            tab={invoiceTab}
            parties={invoiceParties}
            itemPresets={invoiceItemPresets}
            historyItems={invoiceHistory}
            onSaveParty={saveInvoiceParty}
            onDeleteParty={deleteInvoiceParty}
            onSaveItemPreset={saveInvoiceItemPreset}
            onDeleteItemPreset={deleteInvoiceItemPreset}
            onRenameHistoryItem={handleRenameInvoiceHistory}
            onToggleHistoryHidden={handleToggleInvoiceHistoryHidden}
            onDeleteHistoryItem={handleDeleteInvoiceHistory}
            onPrintPdf={() => void handleDownloadInvoicePdf()}
            exportingPdf={exportingInvoicePdf}
            pdfStatusMessage={invoicePdfStatus}
            initialDraft={invoiceInitialDraft}
            onConsumeInitialDraft={() => setInvoiceInitialDraft(null)}
          />
        ) : activeModule === 'guide' ? (
          <GuideView
            activeCategory={guideCategory}
            onSelectCategory={setGuideCategory}
          />
        ) : activeModule === 'pspo' ? (
          <PspoView
            activeTab={pspoTab}
            onSelectTab={setPspoTab}
            favoriteIds={pspoFavorites}
            onToggleFavorite={handleTogglePspoFavorite}
            isCloudSynced={Boolean(isFirebaseConfigured && authUser)}
            initialStoreId={pspoInitialStoreId}
            initialKeyword={pspoInitialKeyword}
            initialOpenDetail={pspoInitialOpenDetail}
            onConsumeInitialSelection={() => {
              setPspoInitialStoreId(null);
              setPspoInitialKeyword(null);
              setPspoInitialOpenDetail(false);
            }}
          />
        ) : activeModule === 'gemini_history' ? (
          <GeminiHistoryView
            sessions={geminiHistory}
            onDelete={handleDeleteLiveHistory}
          />
        ) : (
          <PasskeyHubView
            user={authUser}
            avatarRole={avatarRole}
            companionEnabled={companionEnabled}
            onToggleCompanion={handleToggleCompanion}
            notificationSettings={notificationSettings}
            onSaveNotificationSettings={handleSaveNotificationSettings}
          />
        )}
      </main>

      {/* PDF作成中のフローティング進捗バナー */}
      {activeModule === 'invoice' && invoicePdfStatus && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 print:hidden">
          <div className="pointer-events-auto liquid-glass-bar flex max-w-md items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow-lg">
            {exportingInvoicePdf && (
              <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
            )}
            <span className="break-words">{invoicePdfStatus}</span>
            {!exportingInvoicePdf && (
              <button
                type="button"
                onClick={() => setInvoicePdfStatus(null)}
                className="ml-1 shrink-0 rounded-full px-1.5 py-0.5 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900"
                aria-label="閉じる"
              >
                ×
              </button>
            )}
          </div>
        </div>
      )}

      {/* 下部 Liquid Glass 透過ナビゲーション */}
      {activeModule === 'accounting' && (
        <BottomGlassNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          pendingCount={pendingCount}
        />
      )}

      {activeModule === 'invoice' && (
        <InvoiceBottomNav
          tab={invoiceTab}
          onChangeTab={setInvoiceTab}
          historyCount={invoiceHistory.filter((item) => !item.hiddenAt).length}
        />
      )}

      {activeModule === 'todo' && (
        <TodoBottomNav
          activeStatus={todoStatusFilter}
          onSelectStatus={setTodoStatusFilter}
          onOpenAdd={() => {
            setEditingTodo(null);
            setTodoModalOpen(true);
          }}
          activeCount={activeTodoCount}
        />
      )}

      {activeModule === 'wishlist' && (
        <WishlistBottomNav
          activeStatus={wishlistStatusFilter}
          onSelectStatus={setWishlistStatusFilter}
          onOpenAdd={() => {
            setEditingWishlistItem(null);
            setWishlistModalOpen(true);
          }}
          wantCount={wantWishlistCount}
        />
      )}

      {activeModule === 'shared_space' && (
        <SharedSpaceBottomNav
          activeType={sharedTypeFilter}
          onSelectType={setSharedTypeFilter}
          onOpenAdd={() => {
            setEditingSharedItem(null);
            setSharedModalOpen(true);
          }}
          totalCount={sharedItems.length}
        />
      )}

      {activeModule === 'calendar' && (
        <CalendarBottomNav
          viewMode={calendarViewMode}
          loading={calendarLoading}
          onPrev={handleCalPrev}
          onNext={handleCalNext}
          onOpenAdd={() => {
            setEditingCalendarEvent(null);
            setCalendarModalOpen(true);
          }}
          onRefresh={() => {
            void handleRefreshCalendar();
          }}
        />
      )}

      {activeModule === 'album' && (
        <AlbumBottomNav
          filter={albumFilter}
          onChangeFilter={setAlbumFilter}
          onOpenUpload={() => {
            setAlbumTargetEvent(null);
            setAlbumUploadOpen(true);
          }}
          totalCount={photos.length}
        />
      )}

      {activeModule === 'meals' && avatarRole === 'kazuhiro' && (
        <MealBottomNav
          activeTab={mealTab}
          onSelectTab={setMealTab}
          onOpenScan={() => {
            setEditingMealLog(null);
            setMealScanOpen(true);
          }}
        />
      )}

      {activeModule === 'consulting' && (
        <ConsultingBottomNav
          activeTab={consultingTab}
          onSelectTab={setConsultingTab}
          adoptedReelsCount={
            Object.values(consultingState.reels.items || {}).filter((x) => x?.adopted)
              .length
          }
        />
      )}

      {activeModule === 'guide' && (
        <GuideBottomNav
          activeCategory={guideCategory}
          onSelectCategory={setGuideCategory}
        />
      )}

      {activeModule === 'pspo' && (
        <PspoBottomNav
          activeTab={pspoTab}
          onSelectTab={setPspoTab}
          favoriteCount={pspoFavorites.length}
        />
      )}

      {/* アバター・アカウント切替モーダル */}
      <FloatingModal
        open={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        title="今の気分・アイコン"
      >
        <div className="space-y-4">
          <MoodStatusPanel
            myRole={avatarRole}
            moodStatus={moodStatus}
            saving={savingMood}
            onSelectMood={(moodId) => void handleSelectMood(moodId)}
            onClearMood={() => void handleClearMood()}
          />

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void handleSelectAvatarRole('kazuhiro')}
              className={`flex flex-col items-center gap-2 rounded-2xl p-4 transition ${
                avatarRole === 'kazuhiro'
                  ? 'bg-sky-600 text-white shadow'
                  : 'bg-slate-900/5 text-slate-800'
              }`}
            >
              <img
                src="/avatar-kazuhiro.png"
                alt="和宏"
                className="h-16 w-16 rounded-full border-2 border-white bg-white object-cover"
              />
              <span className="text-sm font-extrabold">かずひろ</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSelectAvatarRole('yu')}
              className={`flex flex-col items-center gap-2 rounded-2xl p-4 transition ${
                avatarRole === 'yu'
                  ? 'bg-sky-600 text-white shadow'
                  : 'bg-slate-900/5 text-slate-800'
              }`}
            >
              <img
                src="/avatar-yu.png"
                alt="裕子"
                className="h-16 w-16 rounded-full border-2 border-white bg-white object-cover"
              />
              <span className="text-sm font-extrabold">ゆうこ</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/5 px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900">
                {avatarRole === 'yu' ? 'もちくん表示' : 'ゆう背景写真の表示'}
              </div>
              <div className="text-[11px] font-bold text-slate-500">
                {companionEnabled ? 'オン' : 'オフ'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={companionEnabled}
              aria-label={
                avatarRole === 'yu' ? 'もちくん表示' : 'ゆう背景写真の表示'
              }
              onClick={() => handleToggleCompanion(!companionEnabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                companionEnabled ? 'bg-sky-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  companionEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setAvatarModalOpen(false);
              navigateModule('passkey_hub');
            }}
            className="w-full rounded-2xl bg-slate-900/10 px-4 py-3 text-sm font-extrabold text-slate-800 transition active:scale-[0.99]"
          >
            Passkey・ログアウト・アプリ更新（設定を開く）
          </button>
        </div>
      </FloatingModal>

      {/* 楽天リンク電話モーダル */}
      <FloatingModal
        open={callModalOpen}
        onClose={() => setCallModalOpen(false)}
        title="楽天リンクで電話"
      >
        {(() => {
          const contact = PARTNER_CONTACTS[callTargetRole];
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-900/5 p-1">
                {(['kazuhiro', 'yu'] as const).map((role) => {
                  const selected = callTargetRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        setCallTargetRole(role);
                        void copyCallNumber(PARTNER_CONTACTS[role].rawNumber);
                      }}
                      className={`rounded-xl py-2 text-sm font-extrabold transition ${
                        selected
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      {PARTNER_CONTACTS[role].name}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3.5 rounded-2xl bg-white/80 p-4">
                <img
                  src={contact.avatar}
                  alt={contact.name}
                  className="h-14 w-14 shrink-0 rounded-full border-2 border-white object-cover shadow-xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-black text-slate-900">{contact.name}</div>
                  <div className="text-base font-extrabold tracking-wide text-slate-600">
                    {contact.displayNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyCallNumber(contact.rawNumber)}
                  className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                    callNumberCopied
                      ? 'bg-emerald-500/15 text-emerald-800'
                      : 'bg-slate-900/10 text-slate-700'
                  }`}
                >
                  {callNumberCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      コピー済み
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      コピー
                    </>
                  )}
                </button>
              </div>

              <a
                href={`tel:${contact.rawNumber}`}
                onClick={() => {
                  void copyCallNumber(contact.rawNumber);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-pink-600 px-5 py-4 text-base font-extrabold text-white shadow-lg transition active:scale-[0.99]"
              >
                <Phone className="h-5 w-5" />
                {contact.name} に電話をかける
              </a>

              <div className="space-y-1.5 rounded-2xl bg-slate-900/5 p-3.5 text-xs font-semibold leading-relaxed text-slate-600">
                <div>
                  ・iPhone の「設定」→「アプリ」→「デフォルトのアプリ」→「通話」で
                  <span className="font-extrabold text-slate-900"> Rakuten Link </span>
                  を選ぶと、上のボタンから直接無料発信できます。
                </div>
                <div>
                  ・標準電話になる場合は、上のボタンを<span className="font-extrabold text-slate-900">長押し</span>して「Rakuten Link」を選ぶか、コピー済みの番号を Rakuten Link に貼り付けてください。
                </div>
              </div>
            </div>
          );
        })()}
      </FloatingModal>

      {/* 「探す」アプリで位置情報共有モーダル */}
      <FloatingModal
        open={findMyModalOpen}
        onClose={() => setFindMyModalOpen(false)}
        title="「探す」で位置情報を共有"
        variant="center"
      >
        {(() => {
          const partner: UserAvatarRole = avatarRole === 'yu' ? 'kazuhiro' : 'yu';
          const contact = PARTNER_CONTACTS[partner];
          return (
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 rounded-2xl bg-white/80 p-4">
                <img
                  src={contact.avatar}
                  alt={contact.name}
                  className="h-14 w-14 shrink-0 rounded-full border-2 border-white object-cover shadow-xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-500">共有する相手</div>
                  <div className="text-lg font-black text-slate-900">{contact.name}</div>
                  {contact.appleId && (
                    <div className="truncate text-xs font-extrabold text-emerald-700">
                      {contact.appleId}
                    </div>
                  )}
                </div>
                {contact.appleId && (
                  <button
                    type="button"
                    onClick={() => void copyFindMyAppleId(contact.appleId!)}
                    className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                      findMyCopied
                        ? 'bg-emerald-500/15 text-emerald-800'
                        : 'bg-slate-900/10 text-slate-700'
                    }`}
                  >
                    {findMyCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        コピー済み
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        コピー
                      </>
                    )}
                  </button>
                )}
              </div>

              <a
                href="findmy://"
                onClick={() => setFindMyModalOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-4 text-base font-extrabold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
              >
                <Radar className="h-5 w-5" />
                「探す」アプリを開く
              </a>

              <div className="space-y-1.5 rounded-2xl bg-slate-900/5 p-3.5 text-xs font-semibold leading-relaxed text-slate-600">
                <div className="font-extrabold text-slate-800">共有オンの手順</div>
                <div>1. 「探す」アプリ下部の <span className="font-extrabold text-slate-900">「人」</span> タブを開く</div>
                <div>2. <span className="font-extrabold text-slate-900">「＋」→「自分の位置情報を共有」</span> をタップ</div>
                <div>
                  3.{' '}
                  {contact.appleId
                    ? <>コピー済みの <span className="font-extrabold text-slate-900">{contact.appleId}</span> を貼り付けて送信</>
                    : <><span className="font-extrabold text-slate-900">{contact.name}</span> を選んで送信</>}
                </div>
                <div className="pt-1 text-[11px] text-slate-500">
                  ※ iPhone の仕様上、Webアプリから位置情報共有のオン/オフを自動で切り替えることはできないため、「探す」アプリから操作してください。
                </div>
              </div>
            </div>
          );
        })()}
      </FloatingModal>

      {/* アルバム写真アップロードモーダル */}
      <AlbumUploadModal
        open={albumUploadOpen}
        fixedEvent={albumTargetEvent}
        availableEvents={calendarEvents}
        onClose={() => {
          setAlbumUploadOpen(false);
          setAlbumTargetEvent(null);
        }}
        onUpload={handleUploadPhotos}
      />

      {/* 食事写真 AI 栄養分析・記録モーダル */}
      <MealScanModal
        open={mealScanOpen && avatarRole === 'kazuhiro'}
        onClose={() => {
          setMealScanOpen(false);
          setEditingMealLog(null);
        }}
        defaultDate={mealSelectedDate}
        defaultPerson={mealSelectedPerson}
        currentUid={authUser?.uid || ''}
        editingRecord={editingMealLog}
        onSave={handleSaveMealLog}
        onDelete={handleDeleteMealLog}
      />

      {/* iCloud カレンダー予定追加・編集モーダル */}
      <CalendarEventModal
        open={calendarModalOpen}
        initialDate={calSelectedDate}
        initialEvent={editingCalendarEvent}
        calendars={calendars}
        defaultCalendarUrl={defaultCreateCalendarUrl}
        onClose={() => {
          setCalendarModalOpen(false);
          setEditingCalendarEvent(null);
        }}
        onSubmit={handleCreateCalendarEvent}
        onUpdate={handleUpdateCalendarEvent}
      />

      {/* ToDo追加・編集モーダル */}
      <TodoModal
        open={todoModalOpen}
        initialItem={editingTodo}
        onClose={() => setTodoModalOpen(false)}
        onSave={handleSaveTodo}
        onDelete={handleDeleteTodo}
      />

      {/* ウィッシュリスト追加・編集モーダル */}
      <WishlistModal
        open={wishlistModalOpen}
        initialItem={editingWishlistItem}
        defaultAuthor={avatarRole}
        onClose={() => setWishlistModalOpen(false)}
        onSave={handleSaveWishlist}
        onDelete={handleDeleteWishlist}
      />

      {/* 共有スペース追加・編集モーダル */}
      <SharedSpaceModal
        open={sharedModalOpen}
        initialItem={editingSharedItem}
        defaultAuthor={avatarRole}
        groups={sharedGroups}
        onCreateGroup={handleCreateSharedGroup}
        onClose={() => setSharedModalOpen(false)}
        onSave={handleSaveSharedItem}
        onDelete={handleDeleteSharedItem}
      />

      {/* レシートスキャンモーダル */}
      <ScanModal
        open={scanOpen}
        initialRecord={editingRecord}
        onClose={() => {
          setScanOpen(false);
          setEditingRecord(null);
        }}
        settings={settings}
        onSave={handleSaveRecord}
        onUpdate={handleUpdateRecord}
      />

      {/* Gemini 統合アシスタント（ボトムシート） */}
      <GeminiAssistantModal
        open={geminiOpen}
        onClose={() => setGeminiOpen(false)}
        currentRole={avatarRole}
        settings={settings}
        todos={todos}
        calendarEvents={calendarEvents}
        wishlistItems={wishlistItems}
        records={records}
        invoiceParties={invoiceParties}
        invoiceItemPresets={invoiceItemPresets}
        onExecuteTask={handleExecuteGeminiTask}
        onSaveLiveHistory={handleSaveLiveHistory}
        onOpenPspo={(options) => {
          setPspoInitialStoreId(options?.storeId ?? null);
          setPspoInitialKeyword(options?.keyword ?? null);
          setPspoInitialOpenDetail(Boolean(options?.openDetail));
          setPspoTab('map');
          navigateModule('pspo');
        }}
      />

      {/* 右下常駐の Gemini フローティングボタン（1つのみ） */}
      {!geminiOpen &&
        (typeof document !== 'undefined' ? (
          createPortal(
            <button
              type="button"
              onClick={() => setGeminiOpen(true)}
              aria-label="Gemini アシスタントを開く"
              className={`fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/95 bg-white/95 shadow-[0_12px_28px_-6px_rgba(15,23,42,0.22),0_0_0_1px_rgba(148,163,184,0.16)] backdrop-blur-xl transition-all hover:scale-105 active:scale-95 sm:right-6 print:hidden ${
                activeModule === 'messages'
                  ? 'bottom-[calc(5.25rem+max(0.75rem,env(safe-area-inset-bottom)))]'
                  : 'bottom-[calc(5.75rem+env(safe-area-inset-bottom))]'
              }`}
            >
              <GeminiSparkleIcon className="h-9 w-9" variant="color" />
            </button>,
            document.body
          )
        ) : null)}

      {/* ハンバーガーメニュー（機能切替ドロワー：ESC・背景クリックで閉じる） */}
      <FloatingModal
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="機能を選ぶ"
        variant="drawer"
      >
        <div className="space-y-2">
          {APP_MODULES.filter(
            (mod) => mod.id !== 'meals' || avatarRole === 'kazuhiro'
          ).map((mod) => {
            const isSelected = activeModule === mod.id;
            const Icon =
              mod.id === 'welcome'
                ? Home
                : mod.id === 'accounting'
                  ? Calculator
                : mod.id === 'invoice'
                  ? FileText
                  : mod.id === 'todo'
                    ? CheckSquare
                    : mod.id === 'wishlist'
                      ? Heart
                      : mod.id === 'shared_space'
                        ? FolderOpen
                        : mod.id === 'calendar'
                          ? Calendar
                          : mod.id === 'album'
                            ? Images
                            : mod.id === 'messages'
                              ? MessageCircle
                              : mod.id === 'meals'
                                ? Utensils
                                : mod.id === 'consulting'
                                ? Compass
                                : mod.id === 'guide'
                                  ? BookOpen
                                  : mod.id === 'pspo'
                                    ? MapPin
                                    : mod.id === 'gemini_history'
                                      ? Radio
                                      : Settings;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  navigateModule(mod.id);
                  setMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition active:scale-[0.98] ${
                  isSelected
                    ? 'bg-sky-600 text-white shadow-md'
                    : 'bg-white/75 text-slate-900 hover:bg-white'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isSelected ? 'bg-white/15' : 'bg-slate-900/5'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-extrabold">{mod.name}</span>
                    {(moduleBadges[mod.id] || mod.badge) && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                          moduleBadges[mod.id]
                            ? 'bg-rose-500 text-white shadow-xs'
                            : isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-900/10 text-slate-600'
                        }`}
                      >
                        {moduleBadges[mod.id] || mod.badge}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          <div className="pt-2">
            <div className="mb-2 border-t border-slate-200/80" />
            <button
              type="button"
              disabled={updatingAppFromMenu}
              onClick={() => {
                if (updatingAppFromMenu) return;
                setUpdatingAppFromMenu(true);
                void forceHardReloadToLatest();
              }}
              className="flex w-full items-center gap-3 rounded-2xl bg-emerald-500/12 px-3 py-2.5 text-left text-emerald-900 transition active:scale-[0.98] disabled:opacity-60"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-700">
                <RefreshCw
                  className={`h-5 w-5 ${updatingAppFromMenu ? 'animate-spin' : ''}`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="truncate text-[15px] font-extrabold">
                  {updatingAppFromMenu ? '更新中...' : 'アプリを最新に更新'}
                </span>
              </div>
            </button>
          </div>
        </div>
      </FloatingModal>

      {companionEnabled && avatarRole === 'yu' && (
        <MochikunCompanion activeModule={activeModule} />
      )}
      {companionEnabled && avatarRole === 'kazuhiro' && (
        <KazuhiroBackgroundPhotos />
      )}
      </div>
      </div>
    </div>
  );
}

export default App;
