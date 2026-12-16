import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Car, Layers, Loader2, LocateFixed, Navigation, X } from 'lucide-react';
import {
  formatHoursLines,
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

function createMarkerIcon(
  store: PspoStore,
  isFav: boolean,
  isSelected: boolean
): L.DivIcon {
  const { pinClass, symbol } = getPinStyle(store);
  const favClass = isFav ? 'is-fav-pin' : '';
  const selectedClass = isSelected ? 'is-selected-pin' : '';
  const favBadge = isFav ? '<span class="pspo-pin-fav-badge">⭐</span>' : '';

  return L.divIcon({
    className: 'pspo-pin-wrapper',
    html: `<div class="pspo-custom-pin ${pinClass} ${favClass} ${selectedClass}"><div class="pspo-custom-pin-inner">${symbol}</div>${favBadge}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -34],
  });
}

function buildPopupElement(
  store: PspoStore,
  isFav: boolean,
  handlers: {
    onToggleFavorite: (storeId: string) => void;
    onShowRoute: (store: PspoStore) => void;
    onOpenDetail: (store: PspoStore) => void;
  }
): HTMLElement {
  const root = document.createElement('div');
  root.style.cssText = 'width:240px; padding:10px; color:#0f172a;';

  // Header row (thumbnail + title/area + fav button)
  const header = document.createElement('div');
  header.style.cssText = 'display:flex; gap:8px; align-items:flex-start; padding-right:22px;';

  const img = document.createElement('img');
  img.src = store.image || PSPO_LOGO_IMAGE;
  img.alt = store.title;
  img.style.cssText =
    'width:42px; height:42px; border-radius:10px; object-fit:cover; background:#f1f5f9; flex-shrink:0;';
  img.onerror = () => {
    img.src = PSPO_LOGO_IMAGE;
    img.style.objectFit = 'contain';
    img.style.background = '#0f172a';
    img.style.padding = '5px';
  };
  header.appendChild(img);

  const info = document.createElement('div');
  info.style.cssText = 'min-w:0; min-width:0; flex:1;';

  const topMeta = document.createElement('div');
  topMeta.style.cssText = 'display:flex; align-items:center; gap:4px; flex-wrap:wrap;';

  const areaSpan = document.createElement('span');
  areaSpan.textContent = store.area_name;
  areaSpan.style.cssText =
    'background:rgba(14,165,233,0.14); color:#0c4a6e; font-size:10px; font-weight:800; padding:1px 6px; border-radius:9999px;';
  topMeta.appendChild(areaSpan);

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.textContent = isFav ? '⭐' : '☆';
  favBtn.title = isFav ? 'お気に入り解除' : 'お気に入り登録';
  favBtn.style.cssText = `border:none; cursor:pointer; font-size:11px; line-height:1; padding:2px 6px; border-radius:9999px; font-weight:800; ${
    isFav
      ? 'background:rgba(250,204,21,0.28); color:#b45309;'
      : 'background:rgba(15,23,42,0.06); color:#64748b;'
  }`;
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handlers.onToggleFavorite(store.id);
  });
  topMeta.appendChild(favBtn);

  info.appendChild(topMeta);

  const titleEl = document.createElement('div');
  titleEl.textContent = store.title;
  titleEl.style.cssText =
    'margin-top:3px; font-size:12.5px; font-weight:900; line-height:1.25; color:#0f172a;';
  info.appendChild(titleEl);

  header.appendChild(info);
  root.appendChild(header);

  // Address + hours summary
  const summary = document.createElement('div');
  summary.style.cssText =
    'margin-top:6px; font-size:10.5px; font-weight:600; line-height:1.35; color:#475569;';
  const addrLine = document.createElement('div');
  addrLine.textContent = `📍 ${store.address}`;
  summary.appendChild(addrLine);

  const firstHours = formatHoursLines(store.hours)[0];
  if (firstHours) {
    const hoursLine = document.createElement('div');
    hoursLine.textContent = `🕒 ${firstHours}`;
    hoursLine.style.marginTop = '1px';
    summary.appendChild(hoursLine);
  }
  root.appendChild(summary);

  // Primary navigation button (Apple Maps / CarPlay)
  const actions = document.createElement('div');
  actions.style.cssText = 'margin-top:8px; display:flex; flex-direction:column; gap:5px;';

  const appleLink = document.createElement('a');
  appleLink.href = getAppleMapsNavUrl(store);
  appleLink.target = '_blank';
  appleLink.rel = 'noopener noreferrer';
  appleLink.style.cssText =
    'display:flex; align-items:center; justify-content:center; gap:5px; background:#0f172a; color:#ffffff; text-decoration:none; font-size:11px; font-weight:800; padding:7px 8px; border-radius:10px;';
  appleLink.textContent = '🧭 Appleマップでナビ（CarPlay）';
  actions.appendChild(appleLink);

  // Secondary buttons (Route / Google / Detail)
  const subRow = document.createElement('div');
  subRow.style.cssText = 'display:grid; grid-template-columns:1fr 1fr 1fr; gap:4px;';

  const routeBtn = document.createElement('button');
  routeBtn.type = 'button';
  routeBtn.textContent = '🚗 ルート';
  routeBtn.style.cssText =
    'border:none; cursor:pointer; background:rgba(14,165,233,0.14); color:#0c4a6e; font-size:10.5px; font-weight:800; padding:6px 4px; border-radius:9px;';
  routeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handlers.onShowRoute(store);
  });
  subRow.appendChild(routeBtn);

  const googleLink = document.createElement('a');
  googleLink.href = getGoogleMapsNavUrl(store);
  googleLink.target = '_blank';
  googleLink.rel = 'noopener noreferrer';
  googleLink.textContent = '🗺 Google';
  googleLink.style.cssText =
    'display:flex; align-items:center; justify-content:center; background:#f8fafc; color:#1e293b; border:1px solid #e2e8f0; text-decoration:none; font-size:10.5px; font-weight:800; padding:6px 4px; border-radius:9px;';
  subRow.appendChild(googleLink);

  const detailBtn = document.createElement('button');
  detailBtn.type = 'button';
  detailBtn.textContent = '📋 詳細';
  detailBtn.style.cssText =
    'cursor:pointer; background:#f8fafc; color:#1e293b; border:1px solid #e2e8f0; font-size:10.5px; font-weight:800; padding:6px 4px; border-radius:9px;';
  detailBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handlers.onOpenDetail(store);
  });
  subRow.appendChild(detailBtn);

  actions.appendChild(subRow);
  root.appendChild(actions);

  return root;
}

/**
 * P・SPO 店舗マップ（Leaflet + OSM Japan / 国土地理院淡色地図 + ポップアップ概要＆ルート案内）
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
  const markersMapRef = useRef<Map<string, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const userCircleRef = useRef<L.Circle | null>(null);
  const routeLayerRef = useRef<L.GeoJSON | null>(null);

  const onSelectStoreRef = useRef(onSelectStore);
  const onToggleFavoriteRef = useRef(onToggleFavorite);
  const onOpenDetailRef = useRef(onOpenDetail);
  const onShowRouteRef = useRef(onShowRoute);

  const [baseLayer, setBaseLayer] = useState<BaseLayerKind>('osm');

  useEffect(() => {
    onSelectStoreRef.current = onSelectStore;
  }, [onSelectStore]);

  useEffect(() => {
    onToggleFavoriteRef.current = onToggleFavorite;
  }, [onToggleFavorite]);

  useEffect(() => {
    onOpenDetailRef.current = onOpenDetail;
  }, [onOpenDetail]);

  useEffect(() => {
    onShowRouteRef.current = onShowRoute;
  }, [onShowRoute]);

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

    map.on('popupopen', (e: L.PopupEvent) => {
      window.requestAnimationFrame(() => {
        const popupEl = e.popup.getElement();
        const wrapper =
          (popupEl?.querySelector('.leaflet-popup-content-wrapper') as HTMLElement | null) ||
          popupEl;
        if (!wrapper) return;
        const mapRect = map.getContainer().getBoundingClientRect();
        const popRect = wrapper.getBoundingClientRect();
        if (popRect.width <= 0 || popRect.height <= 0) return;

        const popCenterX = popRect.left + popRect.width / 2;
        const popCenterY = popRect.top + popRect.height / 2;
        const targetCenterX = mapRect.left + mapRect.width / 2;
        const targetCenterY = mapRect.top + mapRect.height / 2;

        const dx = popCenterX - targetCenterX;
        const dy = popCenterY - targetCenterY;

        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          map.panBy([dx, dy], { animate: true });
        }
      });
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
      markersMapRef.current.clear();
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

  // 店舗マーカー更新（各ピンに概要＆経路案内ポップアップをバインド）
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();
    markersMapRef.current.clear();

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

      const popupEl = buildPopupElement(store, isFav, {
        onToggleFavorite: (id) => onToggleFavoriteRef.current(id),
        onShowRoute: (s) => onShowRouteRef.current(s),
        onOpenDetail: (s) => onOpenDetailRef.current(s),
      });

      marker.bindPopup(popupEl, {
        className: 'pspo-leaflet-popup',
        maxWidth: 260,
        minWidth: 230,
        autoPan: false,
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectStoreRef.current(store);
      });

      marker.addTo(group);
      markersMapRef.current.set(store.id, marker);

      if (isSelected) {
        marker.openPopup();
      }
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

  // 選択店舗へフォーカス移動＆ポップアップ表示
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedStore || focusStoreSignal === 0) return;
    const targetZoom = Math.max(map.getZoom(), 15);
    map.setView([selectedStore.lat, selectedStore.lng], targetZoom, {
      animate: true,
    });
    const marker = markersMapRef.current.get(selectedStore.id);
    if (marker) {
      marker.openPopup();
    }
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

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-3xl border border-white/85 bg-white/70 shadow-[0_12px_36px_-8px_rgba(15,23,42,0.12)]">
      <div ref={containerRef} className="h-[310px] w-full sm:h-[380px] md:h-[440px]" />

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
  );
}
