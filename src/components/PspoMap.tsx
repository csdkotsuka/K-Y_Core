import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Car,
  Info,
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Star,
  X,
} from 'lucide-react';
import {
  formatRouteDistance,
  formatRouteDuration,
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
} from '../lib/pspoStoresData';
import type { PspoRouteInfo, PspoStore, PspoUserLocation } from '../types/pspo';

const MATSUYAMA_CENTER: [number, number] = [33.839, 132.765];

type BaseLayerKind = 'osm' | 'gsi';

interface PspoMapProps {
  stores: PspoStore[];
  favoriteIds: Set<string>;
  selectedStore: PspoStore | null;
  userLocation: PspoUserLocation | null;
  locating: boolean;
  routeGeoJson: GeoJSON.GeoJsonObject | null;
  routeInfo: PspoRouteInfo | null;
  autoFitSignal: number;
  focusStoreSignal: number;
  onSelectStore: (store: PspoStore | null) => void;
  onToggleFavorite: (storeId: string) => void;
  onOpenDetail: (store: PspoStore) => void;
  onShowRoute: (store: PspoStore) => void;
  onClearRoute: () => void;
  onLocateUser: () => void;
}

function getPinStyle(store: PspoStore): { pinClass: string; symbol: string } {
  if (isOfficeStore(store)) {
    return { pinClass: 'pin-office', symbol: '💼' };
  }
  if (isLowerBackBenchStore(store)) {
    return { pinClass: 'pin-crunch', symbol: '🏋️' };
  }
  if (store.has_study_room) {
    return { pinClass: 'pin-study', symbol: '📖' };
  }
  if (store.features?.sauna) {
    return { pinClass: 'pin-sauna', symbol: '♨️' };
  }
  if (isTennisStore(store)) {
    return { pinClass: 'pin-tennis', symbol: '🎾' };
  }
  if (isBoulderStore(store)) {
    return { pinClass: 'pin-boulder', symbol: '🧗' };
  }
  if (isIzakayaStore(store)) {
    return { pinClass: 'pin-boulder', symbol: '🍻' };
  }
  if (isKaraokeStore(store)) {
    return { pinClass: 'pin-karaoke', symbol: '🎤' };
  }
  if (isCafeStore(store) && !store.features?.gym) {
    return { pinClass: 'pin-study', symbol: '☕' };
  }
  if (store.features?.gym) {
    return { pinClass: 'pin-gym', symbol: '💪' };
  }
  if (store.features?.esthe) {
    return { pinClass: 'pin-sauna', symbol: '💆' };
  }
  return { pinClass: 'pin-default', symbol: '🏢' };
}

function createMarkerIcon(store: PspoStore, isFav: boolean, isSelected: boolean): L.DivIcon {
  const { pinClass, symbol } = getPinStyle(store);
  const favClass = isFav ? 'is-fav-pin' : '';
  const selectedClass = isSelected ? 'is-selected-pin' : '';
  const favBadge = isFav
    ? '<span class="pspo-pin-fav-badge">⭐</span>'
    : '';

  return L.divIcon({
    className: 'pspo-pin-wrapper',
    html: `<div class="pspo-custom-pin ${pinClass} ${favClass} ${selectedClass}"><div class="pspo-custom-pin-inner">${symbol}</div>${favBadge}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -34],
  });
}

/**
 * P・SPO 店舗マップ（Leaflet + OSM Japan / 国土地理院淡色地図 + OSRMルート描画）
 */
export function PspoMap({
  stores,
  favoriteIds,
  selectedStore,
  userLocation,
  locating,
  routeGeoJson,
  routeInfo,
  autoFitSignal,
  focusStoreSignal,
  onSelectStore,
  onToggleFavorite,
  onOpenDetail,
  onShowRoute,
  onClearRoute,
  onLocateUser,
}: PspoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const gsiLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const userCircleRef = useRef<L.Circle | null>(null);
  const routeLayerRef = useRef<L.GeoJSON | null>(null);
  const onSelectStoreRef = useRef(onSelectStore);

  const [baseLayer, setBaseLayer] = useState<BaseLayerKind>('osm');

  useEffect(() => {
    onSelectStoreRef.current = onSelectStore;
  }, [onSelectStore]);

  // マップ初期化
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      zoomControl: true,
      attributionControl: true,
    }).setView(MATSUYAMA_CENTER, 12);

    const osmJp = L.tileLayer('https://tile.openstreetmap.jp/{z}/{x}/{y}.png', {
      maxZoom: 18,
      minZoom: 4,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    });

    const gsiPale = L.tileLayer(
      'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
      {
        maxZoom: 18,
        minZoom: 4,
        attribution:
          '&copy; <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>',
      }
    );

    osmJp.on('tileerror', (error: L.TileErrorEvent) => {
      if (error.tile && error.coords) {
        error.tile.src = `https://cyberjapandata.gsi.go.jp/xyz/pale/${error.coords.z}/${error.coords.x}/${error.coords.y}.png`;
      }
    });

    osmJp.addTo(map);

    const markersGroup = L.layerGroup().addTo(map);

    map.on('click', () => {
      onSelectStoreRef.current(null);
    });

    mapRef.current = map;
    osmLayerRef.current = osmJp;
    gsiLayerRef.current = gsiPale;
    markersLayerRef.current = markersGroup;

    const timers = [50, 220, 600].map((ms) =>
      window.setTimeout(() => {
        map.invalidateSize();
      }, ms)
    );

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener('resize', handleResize);
      map.remove();
      mapRef.current = null;
      osmLayerRef.current = null;
      gsiLayerRef.current = null;
      markersLayerRef.current = null;
      userMarkerRef.current = null;
      userCircleRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  // タイルレイヤー切替（OSM Japan ⇔ 国土地理院淡色）
  useEffect(() => {
    const map = mapRef.current;
    const osm = osmLayerRef.current;
    const gsi = gsiLayerRef.current;
    if (!map || !osm || !gsi) return;

    if (baseLayer === 'osm') {
      if (map.hasLayer(gsi)) map.removeLayer(gsi);
      if (!map.hasLayer(osm)) osm.addTo(map);
    } else {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (!map.hasLayer(gsi)) gsi.addTo(map);
    }
  }, [baseLayer]);

  // 店舗マーカー更新
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    for (const store of stores) {
      const isFav = favoriteIds.has(store.id);
      const isSelected = selectedStore?.id === store.id;
      const marker = L.marker([store.lat, store.lng], {
        icon: createMarkerIcon(store, isFav, isSelected),
        zIndexOffset: isSelected ? 600 : isFav ? 200 : 0,
      });

      marker.bindTooltip(store.title, {
        direction: 'top',
        offset: [0, -32],
        opacity: 0.95,
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectStoreRef.current(store);
      });

      marker.addTo(group);
    }
  }, [stores, favoriteIds, selectedStore]);

  // フィルタ変更時の自動フィット（愛媛県内店舗を優先）
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
      const ehimeStores = stores.filter(
        (s) =>
          s.area !== 'other' &&
          !s.address.includes('北海道') &&
          !s.address.includes('愛知')
      );
      const target = ehimeStores.length > 0 ? ehimeStores : stores;
      if (target.length === 1) {
        map.setView([target[0].lat, target[0].lng], 14, { animate: true });
      } else if (target.length > 1) {
        const bounds = L.latLngBounds(target.map((s) => [s.lat, s.lng]));
        if (bounds.isValid()) {
          map.fitBounds(bounds, {
            padding: [28, 28],
            maxZoom: 14,
            animate: true,
          });
        }
      } else {
        map.setView(MATSUYAMA_CENTER, 12, { animate: true });
      }
    }, 60);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFitSignal]);

  // 選択店舗へフォーカス移動
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedStore || focusStoreSignal === 0) return;
    const targetZoom = Math.max(map.getZoom(), 15);
    map.setView([selectedStore.lat, selectedStore.lng], targetZoom, {
      animate: true,
    });
  }, [selectedStore, focusStoreSignal]);

  // 現在地ピン＆精度円
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (userCircleRef.current) {
      map.removeLayer(userCircleRef.current);
      userCircleRef.current = null;
    }

    if (!userLocation) {
      if (userMarkerRef.current) {
        map.removeLayer(userMarkerRef.current);
        userMarkerRef.current = null;
      }
      return;
    }

    if (
      typeof userLocation.accuracy === 'number' &&
      userLocation.accuracy > 0 &&
      userLocation.accuracy < 5000
    ) {
      userCircleRef.current = L.circle([userLocation.lat, userLocation.lng], {
        radius: userLocation.accuracy,
        color: '#0284c7',
        weight: 1,
        opacity: 0.35,
        fillColor: '#0284c7',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(map);
    }

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lng]);
    } else {
      const icon = L.divIcon({
        className: 'pspo-user-location-icon',
        html: '<div class="pspo-user-location-pulse"></div><div class="pspo-user-location-dot"></div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], {
        icon,
        zIndexOffset: 1000,
      }).addTo(map);
    }
  }, [userLocation]);

  // 車ルートポリライン描画
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
    }

    if (!routeGeoJson) return;

    const layer = L.geoJSON(routeGeoJson, {
      style: {
        color: '#0284c7',
        weight: 5,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
      },
    }).addTo(map);
    routeLayerRef.current = layer;

    const bounds = layer.getBounds();
    if (userLocation) {
      bounds.extend([userLocation.lat, userLocation.lng]);
    }
    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [42, 48],
        maxZoom: 15,
        animate: true,
      });
    }
  }, [routeGeoJson, userLocation]);

  const handleRecenterUser = () => {
    if (userLocation && mapRef.current) {
      mapRef.current.setView([userLocation.lat, userLocation.lng], 14, {
        animate: true,
      });
    }
    onLocateUser();
  };

  const selectedIsFav = selectedStore ? favoriteIds.has(selectedStore.id) : false;

  return (
    <div className="space-y-3">
      {/* マップ本体（isolate + z-0 でLeafletの内部z-indexがヘッダーやドロワーを上回らないように閉じ込める） */}
      <div className="relative isolate z-0 overflow-hidden rounded-3xl border border-white/85 bg-white/70 shadow-[0_12px_36px_-8px_rgba(15,23,42,0.12)]">
        <div ref={containerRef} className="h-[340px] w-full sm:h-[400px]" />

        {/* 右上フローティングコントロール（レイヤー切替＆現在地） */}
        <div className="pointer-events-none absolute right-3 top-3 z-[450] flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={handleRecenterUser}
            disabled={locating}
            className="liquid-glass-bar pointer-events-auto flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold text-slate-900 transition active:scale-95 disabled:opacity-70"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-sky-600" />
            )}
            <span>{locating ? '取得中' : '現在地'}</span>
          </button>

          <button
            type="button"
            onClick={() => setBaseLayer((prev) => (prev === 'osm' ? 'gsi' : 'osm'))}
            className="liquid-glass-bar pointer-events-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold text-slate-700 transition active:scale-95"
            title="地図デザインを切替"
          >
            <Layers className="h-3.5 w-3.5 text-slate-600" />
            <span>{baseLayer === 'osm' ? '標準マップ' : '淡色地図'}</span>
          </button>
        </div>

        {/* 車ルートサマリーバナー */}
        {routeInfo && (
          <div className="liquid-glass-bar absolute inset-x-3 bottom-3 z-[460] flex items-start justify-between gap-2.5 rounded-2xl p-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                <Car className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                <span className="truncate">{routeInfo.storeTitle}</span>
              </div>

              {routeInfo.loading ? (
                <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>現在地と車ルートを取得中...</span>
                </div>
              ) : routeInfo.error ? (
                <div className="mt-1 text-xs font-bold text-rose-600">
                  {routeInfo.error}
                </div>
              ) : (
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-extrabold text-sky-900">
                  {routeInfo.distanceMeters !== undefined &&
                  routeInfo.durationSeconds !== undefined ? (
                    <>
                      <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5">
                        📏 {formatRouteDistance(routeInfo.distanceMeters)}
                      </span>
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-900">
                        ⏱ 車で {formatRouteDuration(routeInfo.durationSeconds)}
                      </span>
                    </>
                  ) : routeInfo.fallbackStraightKm !== undefined ? (
                    <span className="text-amber-800">
                      直線距離: 約 {routeInfo.fallbackStraightKm.toFixed(1)} km
                    </span>
                  ) : null}

                  {(() => {
                    const targetStore = stores.find((s) => s.id === routeInfo.storeId);
                    if (!targetStore) return null;
                    return (
                      <a
                        href={getAppleMapsNavUrl(targetStore)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-extrabold text-white"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Appleマップ起動</span>
                      </a>
                    );
                  })()}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClearRoute}
              aria-label="ルートを閉じる"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900/10 text-slate-600 active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* ピン選択時の Liquid Glass プレビューカード */}
      {selectedStore && (
        <div className="liquid-glass rounded-3xl p-4">
          <div className="flex items-start gap-3">
            <img
              src={selectedStore.image}
              alt={selectedStore.title}
              className="h-16 w-16 shrink-0 rounded-2xl bg-white object-cover shadow-xs"
              onError={(e) => {
                e.currentTarget.src = PSPO_LOGO_IMAGE;
                e.currentTarget.className =
                  'h-16 w-16 shrink-0 rounded-2xl bg-slate-900 object-contain p-2 shadow-xs';
              }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-900">
                  {selectedStore.area_name}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(selectedStore.id)}
                    aria-label={selectedIsFav ? 'お気に入り解除' : 'お気に入り登録'}
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition active:scale-90 ${
                      selectedIsFav
                        ? 'bg-amber-400/25 text-amber-600'
                        : 'bg-slate-900/5 text-slate-400'
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${selectedIsFav ? 'fill-amber-500 text-amber-500' : ''}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectStore(null)}
                    aria-label="プレビューを閉じる"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/5 text-slate-500 active:scale-90"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <h3 className="mt-1 text-base font-black leading-snug text-slate-900">
                {selectedStore.title}
              </h3>
              <p className="mt-0.5 flex items-center gap-1 text-xs font-bold text-slate-500">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{selectedStore.address}</span>
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2">
            <a
              href={getAppleMapsNavUrl(selectedStore)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition active:scale-[0.99]"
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
                onClick={() => onShowRoute(selectedStore)}
                className="flex items-center justify-center gap-1 rounded-xl bg-sky-500/15 px-2 py-2 text-xs font-extrabold text-sky-900 transition active:scale-95"
              >
                <Car className="h-3.5 w-3.5" />
                <span>車ルート</span>
              </button>
              <a
                href={getGoogleMapsNavUrl(selectedStore)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1 rounded-xl bg-white/85 px-2 py-2 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition active:scale-95"
              >
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                <span>Google</span>
              </a>
              <button
                type="button"
                onClick={() => onOpenDetail(selectedStore)}
                className="flex items-center justify-center gap-1 rounded-xl bg-white/85 px-2 py-2 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition active:scale-95"
              >
                <Info className="h-3.5 w-3.5 text-slate-600" />
                <span>詳細</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
