import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Car,
  Cloud,
  ExternalLink,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Star,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  calculateDistanceKm,
  formatHoursLines,
  getAppleMapsNavUrl,
  getGoogleMapsNavUrl,
  isBoulderStore,
  isCafeStore,
  isIzakayaStore,
  isKaraokeStore,
  isLowerBackBenchStore,
  isOfficeStore,
  isTennisStore,
  PSPO_LOGO_IMAGE,
  PSPO_LOWER_BACK_BENCH_IMAGE,
  PSPO_MYPAGE_URL,
  PSPO_STORES,
} from '../lib/pspoStoresData';
import type {
  PspoQuickFilter,
  PspoRouteInfo,
  PspoSortMode,
  PspoStore,
  PspoTab,
  PspoUserLocation,
} from '../types/pspo';
import { PspoMap } from './PspoMap';
import { PspoQuizView } from './PspoQuizView';
import { PspoStoreDetailModal } from './PspoStoreDetailModal';

interface PspoViewProps {
  activeTab: PspoTab;
  onSelectTab: (tab: PspoTab) => void;
  favoriteIds: string[];
  onToggleFavorite: (storeId: string) => void;
  isCloudSynced: boolean;
  initialStoreId?: string | null;
  initialKeyword?: string | null;
  initialOpenDetail?: boolean;
  onConsumeInitialSelection?: () => void;
}

interface FilterOption {
  id: PspoQuickFilter;
  label: string;
  emoji: string;
}

const FILTER_OPTIONS: FilterOption[] = [
  { id: 'all', label: '全店舗', emoji: '🏢' },
  { id: 'fav', label: 'お気に入り', emoji: '⭐' },
  { id: 'study', label: 'スタディROOM', emoji: '📖' },
  { id: 'crunch', label: 'ローワーバック', emoji: '🏋️' },
  { id: 'cafe', label: 'カフェ', emoji: '☕' },
  { id: 'office', label: 'オフィス・登記', emoji: '💼' },
  { id: 'sauna', label: 'サウナ・温泉', emoji: '♨️' },
  { id: 'tennis', label: 'テニス', emoji: '🎾' },
  { id: 'boulder', label: 'ボルダリング', emoji: '🧗' },
  { id: 'izakaya', label: '居酒屋・酒場', emoji: '🍻' },
  { id: 'karaoke', label: 'カラオケ', emoji: '🎤' },
  { id: 'gym', label: 'ジム設備', emoji: '💪' },
];

function matchesQuickFilter(
  store: PspoStore,
  filter: PspoQuickFilter,
  favSet: Set<string>
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'fav':
      return favSet.has(store.id);
    case 'cafe':
      return isCafeStore(store);
    case 'office':
      return isOfficeStore(store);
    case 'crunch':
      return isLowerBackBenchStore(store);
    case 'study':
      return Boolean(store.has_study_room);
    case 'sauna':
      return Boolean(store.features?.sauna);
    case 'tennis':
      return isTennisStore(store);
    case 'boulder':
      return isBoulderStore(store);
    case 'izakaya':
      return isIzakayaStore(store);
    case 'karaoke':
      return isKaraokeStore(store);
    case 'gym':
      return Boolean(store.features?.gym);
    default:
      return true;
  }
}

/**
 * P・SPO 店舗マップ＆ナビ 統合ビュー（K-Y_Core Liquid Glass UI準拠）
 */
export function PspoView({
  activeTab,
  onSelectTab,
  favoriteIds,
  onToggleFavorite,
  isCloudSynced,
  initialStoreId,
  initialKeyword,
  initialOpenDetail,
  onConsumeInitialSelection,
}: PspoViewProps) {
  const [quickFilter, setQuickFilter] = useState<PspoQuickFilter>('all');
  const [keyword, setKeyword] = useState('');
  const [sortMode, setSortMode] = useState<PspoSortMode>('default');
  const [selectedStore, setSelectedStore] = useState<PspoStore | null>(null);
  const [detailStore, setDetailStore] = useState<PspoStore | null>(null);

  const [userLocation, setUserLocation] = useState<PspoUserLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [routeGeoJson, setRouteGeoJson] = useState<GeoJSON.GeoJsonObject | null>(null);
  const [routeInfo, setRouteInfo] = useState<PspoRouteInfo | null>(null);

  const [autoFitSignal, setAutoFitSignal] = useState(0);
  const [focusStoreSignal, setFocusStoreSignal] = useState(0);
  const mapTopRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!initialStoreId && !initialKeyword) return;
    setQuickFilter('all');
    if (activeTab !== 'map') {
      onSelectTab('map');
    }
    const target = initialStoreId
      ? PSPO_STORES.find((s) => s.id === initialStoreId) || null
      : null;
    if (target) {
      setKeyword(initialKeyword || target.name);
      setSelectedStore(target);
      setFocusStoreSignal((n) => n + 1);
      if (initialOpenDetail) {
        setDetailStore(target);
      }
    } else if (initialKeyword) {
      setKeyword(initialKeyword);
      setAutoFitSignal((n) => n + 1);
    }
    onConsumeInitialSelection?.();
  }, [
    initialStoreId,
    initialKeyword,
    initialOpenDetail,
    activeTab,
    onSelectTab,
    onConsumeInitialSelection,
  ]);

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    searchInputRef.current?.blur();
  };

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const effectiveFilter: PspoQuickFilter = activeTab === 'fav' ? 'fav' : quickFilter;

  const categoryCounts = useMemo(() => {
    const counts: Record<PspoQuickFilter, number> = {
      all: PSPO_STORES.length,
      fav: favSet.size,
      cafe: 0,
      office: 0,
      crunch: 0,
      study: 0,
      sauna: 0,
      tennis: 0,
      boulder: 0,
      izakaya: 0,
      karaoke: 0,
      gym: 0,
    };
    for (const s of PSPO_STORES) {
      if (isCafeStore(s)) counts.cafe += 1;
      if (isOfficeStore(s)) counts.office += 1;
      if (isLowerBackBenchStore(s)) counts.crunch += 1;
      if (s.has_study_room) counts.study += 1;
      if (s.features?.sauna) counts.sauna += 1;
      if (isTennisStore(s)) counts.tennis += 1;
      if (isBoulderStore(s)) counts.boulder += 1;
      if (isIzakayaStore(s)) counts.izakaya += 1;
      if (isKaraokeStore(s)) counts.karaoke += 1;
      if (s.features?.gym) counts.gym += 1;
    }
    return counts;
  }, [favSet]);

  const distanceMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!userLocation) return map;
    for (const s of PSPO_STORES) {
      map.set(s.id, calculateDistanceKm(userLocation.lat, userLocation.lng, s.lat, s.lng));
    }
    return map;
  }, [userLocation]);

  const filteredStores = useMemo(() => {
    const q = keyword
      .trim()
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
      .replace(/[・･\s]+/g, '');
    const list = PSPO_STORES.filter((s) => {
      if (!matchesQuickFilter(s, effectiveFilter, favSet)) return false;
      if (q) {
        const haystack =
          `${s.title} ${s.name} ${s.furigana || ''} ${s.address} ${s.area_name} ${(s.tags || []).join(' ')}`
            .toLowerCase()
            .replace(/[\u30a1-\u30f6]/g, (ch) =>
              String.fromCharCode(ch.charCodeAt(0) - 0x60)
            )
            .replace(/[・･\s]+/g, '');
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortMode === 'distance' && userLocation) {
      list.sort(
        (a, b) => (distanceMap.get(a.id) ?? 9999) - (distanceMap.get(b.id) ?? 9999)
      );
    } else if (sortMode === 'name') {
      list.sort((a, b) => a.title.localeCompare(b.title, 'ja'));
    } else {
      list.sort((a, b) => {
        const aFav = favSet.has(a.id) ? 1 : 0;
        const bFav = favSet.has(b.id) ? 1 : 0;
        return bFav - aFav;
      });
    }

    return list;
  }, [effectiveFilter, keyword, sortMode, favSet, userLocation, distanceMap]);

  // すでに位置情報権限が許可されている場合はバックグラウンドで現在地を追跡
  const startWatchingLocation = useCallback(() => {
    if (!navigator.geolocation || watchIdRef.current !== null) return;
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      () => {
        // silent background watch error
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    if (
      !navigator.geolocation ||
      !navigator.permissions ||
      typeof navigator.permissions.query !== 'function'
    ) {
      return;
    }
    let active = true;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (active && status.state === 'granted') {
          startWatchingLocation();
        }
      })
      .catch(() => {
        // ignore unsupported permissions query
      });
    return () => {
      active = false;
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [startWatchingLocation]);

  const requestUserLocation = useCallback(async (): Promise<PspoUserLocation> => {
    if (!navigator.geolocation) {
      throw new Error('お使いの端末・ブラウザでは位置情報がサポートされていません。');
    }
    setLocating(true);
    setLocationError(null);
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc: PspoUserLocation = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
          setUserLocation(loc);
          setLocating(false);
          startWatchingLocation();
          resolve(loc);
        },
        () => {
          setLocating(false);
          const msg = '現在地を取得できませんでした。位置情報の許可設定をご確認ください。';
          setLocationError(msg);
          reject(new Error(msg));
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  }, [startWatchingLocation]);

  const handleLocateClick = async () => {
    try {
      await requestUserLocation();
      setSortMode('distance');
    } catch {
      // locationError state already updated
    }
  };

  const handleSelectQuickFilter = (filter: PspoQuickFilter) => {
    if (activeTab === 'fav' && filter !== 'fav') {
      onSelectTab('list');
    }
    const next = quickFilter === filter && filter !== 'all' ? 'all' : filter;
    setQuickFilter(next);
    setAutoFitSignal((n) => n + 1);
  };

  const handleFocusOnMap = (store: PspoStore) => {
    setSelectedStore(store);
    setFocusStoreSignal((n) => n + 1);
    if (activeTab !== 'map') {
      onSelectTab('map');
    }
    window.setTimeout(() => {
      mapTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleShowRoute = async (store: PspoStore) => {
    setDetailStore(null);
    setSelectedStore(store);
    if (activeTab !== 'map') {
      onSelectTab('map');
    }
    window.setTimeout(() => {
      mapTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);

    setRouteGeoJson(null);
    setRouteInfo({
      storeId: store.id,
      storeTitle: store.title,
      loading: true,
    });

    let origin = userLocation;
    if (!origin) {
      try {
        origin = await requestUserLocation();
      } catch (err) {
        setRouteInfo({
          storeId: store.id,
          storeTitle: store.title,
          error:
            err instanceof Error
              ? err.message
              : '現在地を取得できませんでした。',
        });
        return;
      }
    }

    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${store.lng},${store.lat}?overview=full&geometries=geojson`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        routes?: Array<{
          geometry: GeoJSON.GeoJsonObject;
          distance: number;
          duration: number;
        }>;
      };
      const route = data.routes?.[0];
      if (!route) throw new Error('ルートが見つかりませんでした');

      setRouteGeoJson(route.geometry);
      setRouteInfo({
        storeId: store.id,
        storeTitle: store.title,
        distanceMeters: route.distance,
        durationSeconds: route.duration,
      });
    } catch {
      const straightKm = calculateDistanceKm(
        origin.lat,
        origin.lng,
        store.lat,
        store.lng
      );
      setRouteInfo({
        storeId: store.id,
        storeTitle: store.title,
        fallbackStraightKm: straightKm,
      });
    }
  };

  const handleClearRoute = () => {
    setRouteGeoJson(null);
    setRouteInfo(null);
  };

  // クイズタブの場合はクイズビューを表示
  if (activeTab === 'quiz') {
    return <PspoQuizView />;
  }

  const spotlight = (() => {
    if (effectiveFilter === 'office') {
      return {
        tone: 'border-blue-200/80 bg-blue-50/80 text-blue-900',
        emoji: '💼',
        title: 'P・SPO WORKS（法人登記・シェアオフィス）',
        desc: '起業・法人登記・住所利用・専用ポスト・会議室完備！24時間利用できる松山市駅近くの湊町店＆御宝店です。',
      };
    }
    if (effectiveFilter === 'crunch') {
      return {
        tone: 'border-orange-200/80 bg-orange-50/80 text-orange-900',
        image: PSPO_LOWER_BACK_BENCH_IMAGE,
        title: `ローワーバックベンチ設置店舗（${filteredStores.length}店舗）`,
        desc: '腰・臀筋・ハムストリングスを集中的に鍛える自重バックエクステンションベンチ導入店舗です。',
      };
    }
    if (effectiveFilter === 'study') {
      return {
        tone: 'border-sky-200/80 bg-sky-50/80 text-sky-900',
        emoji: '📖',
        title: `スタディROOM / 自習室・カフェ併設（${filteredStores.length}店舗）`,
        desc: '24時間いつでも集中できる個別ブース・Wi-Fi・電源完備！自習・リモートワークに最適です。',
      };
    }
    if (effectiveFilter === 'tennis') {
      return {
        tone: 'border-lime-200/80 bg-lime-50/80 text-lime-900',
        emoji: '🎾',
        title: '本格オートテニス設備（MEGA東石井店）',
        desc: '天候を気にせずストローク・ボレー練習ができる本格テニスマシン完備！P・SPO会員は無料です。',
      };
    }
    if (effectiveFilter === 'boulder') {
      return {
        tone: 'border-amber-200/80 bg-amber-50/80 text-amber-900',
        emoji: '🧗',
        title: '愛媛県最大級 本格ボルダリング（DAINO土居田店）',
        desc: '初心者から上級者まで登れる本格ウォール！利用料・シューズ・チョークレンタルすべて無料です。',
      };
    }
    if (effectiveFilter === 'izakaya') {
      return {
        tone: 'border-amber-200/80 bg-amber-50/80 text-amber-900',
        emoji: '🍻',
        title: 'P・SPO 酒場 / 居酒屋・飲食店舗',
        desc: '会員限定の半額セルフ居酒屋「P・SPO酒場（大街道）」や食堂など、お得に飲食を楽しめる店舗です。',
      };
    }
    if (effectiveFilter === 'cafe') {
      return {
        tone: 'border-sky-200/80 bg-sky-50/80 text-sky-900',
        emoji: '☕',
        title: 'P・SPO Cafe / 自習＆カフェ併設店舗',
        desc: 'コーヒーサーバーや電源・Wi-Fiを完備し、作業や読書、リラックスに最適な店舗です。',
      };
    }
    if (effectiveFilter === 'karaoke') {
      return {
        tone: 'border-pink-200/80 bg-pink-50/80 text-pink-900',
        emoji: '🎤',
        title: `カラオケボックス・個室カラオケ（${filteredStores.length}店舗）`,
        desc: '防音個室でカラオケや楽器演奏・歌の練習が楽しめる店舗です。',
      };
    }
    return null;
  })();

  return (
    <div className="space-y-3.5 pb-6">
      {/* トップアクション＆検索・絞り込みカード */}
      <section className="liquid-glass rounded-3xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={PSPO_LOGO_IMAGE}
              alt="P・SPO"
              className="h-9 w-9 shrink-0 rounded-xl bg-slate-900 object-contain p-1.5 shadow-xs"
            />
            <div className="min-w-0">
              <div className="whitespace-nowrap text-sm font-black text-slate-900">
                {activeTab === 'fav'
                  ? `お気に入り（${filteredStores.length}件）`
                  : `全${PSPO_STORES.length}店舗`}
              </div>
              <div className="flex items-center gap-1 whitespace-nowrap text-[11px] font-bold text-slate-500">
                <Cloud className="h-3 w-3 shrink-0 text-emerald-600" />
                <span>{isCloudSynced ? '自動同期中' : 'プレビュー'}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleLocateClick()}
              disabled={locating}
              className="flex items-center gap-1 whitespace-nowrap rounded-full bg-sky-500/15 px-3 py-1.5 text-xs font-extrabold text-sky-900 transition active:scale-95 disabled:opacity-60"
            >
              {locating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              <span>現在地</span>
            </button>
            <a
              href={PSPO_MYPAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 whitespace-nowrap rounded-full bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white shadow-xs transition active:scale-95"
              title="P・SPO 会員マイページ（ログイン・予約・会員証）"
            >
              <UserCircle2 className="h-3.5 w-3.5" />
              <span>マイページ</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </a>
          </div>
        </div>

        {/* キーワード検索 */}
        <form onSubmit={handleSearchSubmit} className="relative mt-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.currentTarget.blur();
              }
            }}
            placeholder="店舗名、地域、設備で検索..."
            enterKeyHint="search"
            className="w-full rounded-2xl bg-white/85 py-2.5 pl-10 pr-10 text-sm font-bold text-slate-900 ring-1 ring-slate-200/80 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 [&::-webkit-search-cancel-button]:hidden"
          />
          {keyword && (
            <button
              type="button"
              onClick={() => setKeyword('')}
              aria-label="検索語をクリア"
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/10 text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>

        {/* クイックカテゴリフィルタ（横スクロール） */}
        {activeTab !== 'fav' && (
          <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
            {FILTER_OPTIONS.map((opt) => {
              const selected = quickFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectQuickFilter(opt.id)}
                  className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                    selected
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-white/75 text-slate-700 ring-1 ring-slate-200/70 hover:bg-white'
                  }`}
                >
                  <span>{opt.emoji}</span>
                  <span>{opt.label}</span>
                  <span
                    className={`ml-0.5 text-[11px] ${
                      selected ? 'text-white/75' : 'text-slate-400'
                    }`}
                  >
                    ({categoryCounts[opt.id]})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 結果件数＆並び替え */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5">
          <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-extrabold text-slate-600">
            <span>
              <strong className="text-sm text-slate-900">{filteredStores.length}</strong> 店舗
            </span>
            {activeTab !== 'fav' && quickFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setQuickFilter('all');
                  setAutoFitSignal((n) => n + 1);
                }}
                className="shrink-0 whitespace-nowrap rounded-full bg-slate-900/10 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-700 active:scale-95"
              >
                解除 ✕
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-slate-900/5 p-0.5 text-[11px] font-extrabold">
            {(
              [
                { id: 'default', label: '標準' },
                { id: 'distance', label: '近い順' },
                { id: 'name', label: '名前順' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'distance' && !userLocation) {
                    void handleLocateClick();
                  } else {
                    setSortMode(item.id);
                  }
                }}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 transition ${
                  sortMode === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {locationError && (
          <div className="mt-2.5 rounded-2xl bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700">
            {locationError}
          </div>
        )}
      </section>

      {/* マップビュー（マップタブ時） */}
      {activeTab === 'map' && (
        <div ref={mapTopRef} className="scroll-mt-20">
          <PspoMap
            stores={filteredStores}
            favoriteIds={favSet}
            selectedStore={selectedStore}
            userLocation={userLocation}
            locating={locating}
            routeGeoJson={routeGeoJson}
            routeInfo={routeInfo}
            autoFitSignal={autoFitSignal}
            focusStoreSignal={focusStoreSignal}
            onSelectStore={setSelectedStore}
            onToggleFavorite={onToggleFavorite}
            onOpenDetail={setDetailStore}
            onShowRoute={(store) => void handleShowRoute(store)}
            onClearRoute={handleClearRoute}
            onLocateUser={() => void handleLocateClick()}
          />
        </div>
      )}

      {/* カテゴリ別スポットライトバナー */}
      {spotlight && (
        <div
          className={`flex items-center gap-3 rounded-3xl border p-4 backdrop-blur-md ${spotlight.tone}`}
        >
          {spotlight.image ? (
            <img
              src={spotlight.image}
              alt={spotlight.title}
              className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-xs"
              onError={(e) => {
                e.currentTarget.src =
                  'https://pspo.jp/wp2022/wp-content/uploads/2022/02/img_machine_11.jpg';
              }}
            />
          ) : (
            <div className="text-3xl">{spotlight.emoji}</div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-black">{spotlight.title}</div>
            <p className="mt-0.5 text-xs font-semibold leading-relaxed opacity-85">
              {spotlight.desc}
            </p>
          </div>
        </div>
      )}

      {/* 店舗一覧カード */}
      {filteredStores.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-8 text-center">
          <div className="text-4xl">{effectiveFilter === 'fav' ? '⭐' : '🔍'}</div>
          <div className="mt-2 text-base font-black text-slate-800">
            {effectiveFilter === 'fav'
              ? 'お気に入りの店舗がまだありません'
              : '該当する店舗が見つかりませんでした'}
          </div>
          <p className="mt-1.5 text-xs font-bold leading-relaxed text-slate-500">
            {effectiveFilter === 'fav'
              ? '店舗カードの「☆」をタップすると登録され、他の端末にも自動で同期されます。'
              : 'キーワードや絞り込み条件を変えてお試しください。'}
          </p>
          {effectiveFilter === 'fav' && (
            <button
              type="button"
              onClick={() => {
                setQuickFilter('all');
                onSelectTab('list');
              }}
              className="mt-4 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition active:scale-95"
            >
              全店舗を見る
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredStores.map((store) => {
            const isFav = favSet.has(store.id);
            const distKm = distanceMap.get(store.id);
            const firstHours = formatHoursLines(store.hours)[0] || store.hours;
            const isSelected = selectedStore?.id === store.id;

            const featureBadges: Array<{ label: string; style: string }> = [];
            if (isOfficeStore(store)) {
              featureBadges.push({
                label: '💼 法人登記・オフィス',
                style: 'bg-blue-500/15 text-blue-900',
              });
            }
            if (isLowerBackBenchStore(store)) {
              featureBadges.push({
                label: '🏋️ ローワーバック',
                style: 'bg-orange-500/15 text-orange-900',
              });
            }
            if (store.has_study_room) {
              featureBadges.push({
                label: '📖 スタディROOM',
                style: 'bg-sky-500/15 text-sky-900',
              });
            }
            if (isTennisStore(store)) {
              featureBadges.push({
                label: '🎾 テニス',
                style: 'bg-lime-500/15 text-lime-900',
              });
            }
            if (isBoulderStore(store)) {
              featureBadges.push({
                label: '🧗 ボルダリング',
                style: 'bg-amber-500/15 text-amber-900',
              });
            }
            if (isIzakayaStore(store)) {
              featureBadges.push({
                label: '🍻 居酒屋・酒場',
                style: 'bg-amber-500/15 text-amber-900',
              });
            }
            if (isCafeStore(store)) {
              featureBadges.push({
                label: '☕ カフェ',
                style: 'bg-teal-500/15 text-teal-900',
              });
            }
            if (isKaraokeStore(store)) {
              featureBadges.push({
                label: '🎤 カラオケ',
                style: 'bg-pink-500/15 text-pink-900',
              });
            }

            return (
              <article
                key={store.id}
                onClick={() => handleFocusOnMap(store)}
                className={`liquid-glass cursor-pointer rounded-3xl p-4 transition active:scale-[0.995] ${
                  isSelected ? 'ring-2 ring-slate-900' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <img
                    src={store.image}
                    alt={store.title}
                    loading="lazy"
                    className="h-16 w-16 shrink-0 rounded-2xl bg-slate-100 object-cover shadow-xs"
                    onError={(e) => {
                      e.currentTarget.src = PSPO_LOGO_IMAGE;
                      e.currentTarget.className =
                        'h-16 w-16 shrink-0 rounded-2xl bg-slate-900 object-contain p-2 shadow-xs';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-900">
                          {store.area_name}
                        </span>
                        {distKm !== undefined && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold text-emerald-900">
                            約 {distKm.toFixed(1)} km
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(store.id);
                        }}
                        aria-label={isFav ? 'お気に入り解除' : 'お気に入り登録'}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
                          isFav
                            ? 'bg-amber-400/25 text-amber-600'
                            : 'bg-slate-900/5 text-slate-400 hover:text-amber-500'
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 ${isFav ? 'fill-amber-500 text-amber-500' : ''}`}
                        />
                      </button>
                    </div>

                    <h3 className="mt-1 text-base font-black leading-snug text-slate-900">
                      {store.title}
                    </h3>
                    <p className="mt-0.5 text-xs font-bold text-slate-500">
                      📍 {store.address}
                    </p>
                  </div>
                </div>

                {/* 営業時間・駐車場の要点 */}
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold text-slate-600">
                  <span>🕒 {firstHours}</span>
                  <span>🅿️ {store.parking}</span>
                </div>

                {/* 特長バッジ＆タグ */}
                {(featureBadges.length > 0 || store.tags.length > 0) && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {featureBadges.map((b) => (
                      <span
                        key={b.label}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${b.style}`}
                      >
                        {b.label}
                      </span>
                    ))}
                    {store.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-slate-900/5 px-2.5 py-0.5 text-[11px] font-bold text-slate-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* アクションボタン */}
                <div className="mt-3.5 space-y-2" onClick={(e) => e.stopPropagation()}>
                  <a
                    href={getAppleMapsNavUrl(store)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition active:scale-[0.99]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Appleマップでナビ</span>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]">
                      CarPlay対応
                    </span>
                  </a>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleShowRoute(store)}
                      className="flex items-center justify-center gap-1 rounded-xl bg-sky-500/15 px-2 py-2 text-xs font-extrabold text-sky-900 transition active:scale-95"
                    >
                      <Car className="h-3.5 w-3.5" />
                      <span>ルート</span>
                    </button>
                    <a
                      href={getGoogleMapsNavUrl(store)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1 rounded-xl bg-white/85 px-2 py-2 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition active:scale-95"
                    >
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Google</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setDetailStore(store)}
                      className="flex items-center justify-center gap-1 rounded-xl bg-white/85 px-2 py-2 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition active:scale-95"
                    >
                      <Info className="h-3.5 w-3.5 text-slate-600" />
                      <span>詳細</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 店舗詳細モーダル */}
      <PspoStoreDetailModal
        store={detailStore}
        isFavorite={detailStore ? favSet.has(detailStore.id) : false}
        distanceKm={detailStore ? distanceMap.get(detailStore.id) : undefined}
        onClose={() => setDetailStore(null)}
        onToggleFavorite={onToggleFavorite}
        onShowRoute={(store) => void handleShowRoute(store)}
      />
    </div>
  );
}
