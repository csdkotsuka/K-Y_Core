import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface LiveSnapshotMapProps {
  lat: number;
  lng: number;
  label?: string;
}

/**
 * Gemini 履歴の写真プレビューモーダル内で撮影地点を表示するコンパクト地図
 */
export function LiveSnapshotMap({ lat, lng, label }: LiveSnapshotMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      zoomControl: true,
      attributionControl: true,
    }).setView([lat, lng], 14);

    L.tileLayer('https://tile.openstreetmap.jp/{z}/{x}/{y}.png', {
      maxZoom: 18,
      minZoom: 4,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);

    const icon = L.divIcon({
      className: 'pspo-user-location-icon',
      html: '<div class="pspo-user-location-pulse"></div><div class="pspo-user-location-dot"></div>',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    const marker = L.marker([lat, lng], { icon }).addTo(map);
    if (label) {
      marker.bindPopup(label).openPopup();
    }

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
    };
  }, [lat, lng, label]);

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 shadow-xs">
      <div ref={containerRef} className="h-52 w-full sm:h-60" />
    </div>
  );
}
