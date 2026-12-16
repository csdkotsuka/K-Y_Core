import {
  Car,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  ParkingCircle,
  Phone,
  Search,
  Star,
  UserCheck,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import {
  formatHoursLines,
  getAppleMapsNavUrl,
  getAppleMapsSearchUrl,
  getGoogleMapsNavUrl,
  getGoogleMapsSearchUrl,
  isBoulderStore,
  isIzakayaStore,
  isKaraokeStore,
  isLowerBackBenchStore,
  isOfficeStore,
  isTennisStore,
  PSPO_LOGO_IMAGE,
  PSPO_LOWER_BACK_BENCH_IMAGE,
} from '../lib/pspoStoresData';
import type { PspoStore } from '../types/pspo';

interface PspoStoreDetailModalProps {
  store: PspoStore | null;
  isFavorite: boolean;
  distanceKm?: number;
  onClose: () => void;
  onToggleFavorite: (storeId: string) => void;
  onShowRoute: (store: PspoStore) => void;
}

/**
 * P・SPO 店舗詳細フローティングモーダル（ESC・背景クリックで閉じる）
 */
export function PspoStoreDetailModal({
  store,
  isFavorite,
  distanceKm,
  onClose,
  onToggleFavorite,
  onShowRoute,
}: PspoStoreDetailModalProps) {
  if (!store) return null;

  const appleNavUrl = getAppleMapsNavUrl(store);
  const appleSearchUrl = getAppleMapsSearchUrl(store);
  const googleNavUrl = getGoogleMapsNavUrl(store);
  const googleSearchUrl = getGoogleMapsSearchUrl(store);
  const hoursLines = formatHoursLines(store.hours);
  const cleanTel = store.tel ? store.tel.replace(/[^0-9]/g, '') : '';

  const showOffice = isOfficeStore(store);
  const showBench = isLowerBackBenchStore(store);
  const showStudy = Boolean(store.has_study_room);
  const showTennis = isTennisStore(store);
  const showBoulder = isBoulderStore(store);
  const showKaraoke = isKaraokeStore(store);
  const showIzakaya = isIzakayaStore(store);

  return (
    <FloatingModal open={Boolean(store)} onClose={onClose} title="店舗詳細">
      <div className="space-y-4">
        {/* 店舗写真＆お気に入りボタン */}
        <div className="relative overflow-hidden rounded-2xl bg-slate-100">
          <img
            src={store.image}
            alt={store.title}
            className="h-48 w-full object-cover"
            onError={(e) => {
              e.currentTarget.src = PSPO_LOGO_IMAGE;
              e.currentTarget.className = 'h-48 w-full object-contain bg-slate-900 p-8';
            }}
          />
          <button
            type="button"
            onClick={() => onToggleFavorite(store.id)}
            className={`absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold shadow-md backdrop-blur-md transition active:scale-95 ${
              isFavorite
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/90 text-slate-800 hover:bg-white'
            }`}
          >
            <Star
              className={`h-4 w-4 ${isFavorite ? 'fill-slate-950 text-slate-950' : 'text-amber-500'}`}
            />
            <span>{isFavorite ? 'お気に入り中' : 'お気に入り'}</span>
          </button>
        </div>

        {/* タイトル・エリア・住所 */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-sky-500/15 px-3 py-1 text-xs font-extrabold text-sky-900">
              {store.area_name}
            </span>
            {distanceKm !== undefined && (
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-900">
                現在地から約 {distanceKm.toFixed(1)} km
              </span>
            )}
          </div>
          <h3 className="mt-2 text-xl font-black leading-snug text-slate-900">
            {store.title}
          </h3>
          <a
            href={googleSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex items-start gap-1.5 text-sm font-bold text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900"
          >
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <span>{store.address}</span>
          </a>
        </div>

        {/* 特長ハイライトセクション */}
        {showOffice && (
          <div className="rounded-2xl border border-blue-200/80 bg-blue-50/80 p-3.5">
            <div className="text-sm font-black text-blue-900">
              💼 法人登記・住所利用・シェアオフィス対応店舗
            </div>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-blue-800">
              会社設立・法人登記やビジネス住所登録が可能！専用ポスト・WEBブース・会議室完備。さらにP・SPO各店のジムや自習室も使えるワークスペースです。
            </p>
          </div>
        )}

        {showBench && (
          <div className="flex items-center gap-3 rounded-2xl border border-orange-200/80 bg-orange-50/80 p-3.5">
            <img
              src={PSPO_LOWER_BACK_BENCH_IMAGE}
              alt="ローワーバックベンチ"
              className="h-16 w-16 shrink-0 rounded-xl object-cover shadow-xs"
              onError={(e) => {
                e.currentTarget.src =
                  'https://pspo.jp/wp2022/wp-content/uploads/2022/02/img_machine_11.jpg';
              }}
            />
            <div className="min-w-0">
              <div className="text-sm font-black text-orange-900">
                🏋️ ローワーバックベンチ（背筋台）完備
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-orange-800">
                腰・殿筋・ハムストリングス（背筋群・体幹）の自重トレーニングが可能な多機能ベンチです。
              </p>
            </div>
          </div>
        )}

        {showStudy && (
          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/80 p-3.5">
            <div className="text-sm font-black text-sky-900">
              📖 スタディROOM / 自習室・作業ブース完備
            </div>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-sky-800">
              Wi-Fi・電源・集中個別ブースが整っており、勉強やリモートワークに最適です。
            </p>
          </div>
        )}

        {showTennis && (
          <div className="rounded-2xl border border-lime-200/80 bg-lime-50/80 p-3.5">
            <div className="text-sm font-black text-lime-900">
              🎾 本格オートテニス設備（テニスマシン完備）
            </div>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-lime-800">
              ストロークやボレーの反復練習が可能！P・SPO会員なら無料で天候を気にせず利用できます。
            </p>
          </div>
        )}

        {showBoulder && (
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-3.5">
            <div className="text-sm font-black text-amber-900">
              🧗 愛媛県最大級 本格ボルダリング完備
            </div>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-amber-800">
              専門スタッフ常駐で初心者も安心！P・SPO会員は利用料・シューズ・チョークレンタルすべて無料です。
            </p>
          </div>
        )}

        {showKaraoke && (
          <div className="rounded-2xl border border-pink-200/80 bg-pink-50/80 p-3.5">
            <div className="text-sm font-black text-pink-900">
              🎤 カラオケボックス・個室カラオケ完備
            </div>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-pink-800">
              最新のカラオケ設備を備えた防音個室！歌の練習やリフレッシュ、お友達との楽しい時間に利用可能です。
            </p>
          </div>
        )}

        {showIzakaya && (
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-3.5">
            <div className="text-sm font-black text-amber-900">
              🍻 会員限定セルフ居酒屋・酒場・飲食設備
            </div>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-amber-800">
              生ビール・ハイボール等が相場の半額で楽しめるセルフサービス酒場や食事処が併設されています。
            </p>
          </div>
        )}

        {/* 基本情報 */}
        <div className="space-y-2.5 rounded-2xl bg-slate-900/5 p-4 text-sm text-slate-700">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-slate-500">営業時間</div>
              <div className="mt-0.5 space-y-0.5 font-bold text-slate-900">
                {hoursLines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </div>
          </div>

          {store.staff_hours && (
            <div className="flex items-start gap-2.5">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-slate-500">スタッフ在室</div>
                <div className="mt-0.5 font-bold text-slate-900">{store.staff_hours}</div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5">
            <ParkingCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-slate-500">駐車場</div>
              <div className="mt-0.5 font-bold text-slate-900">{store.parking}</div>
            </div>
          </div>

          {cleanTel && (
            <div className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-slate-500">店舗電話</div>
                <a
                  href={`tel:${cleanTel}`}
                  className="mt-0.5 inline-block font-extrabold text-sky-700 underline underline-offset-2"
                >
                  {store.tel}
                </a>
              </div>
            </div>
          )}
        </div>

        {/* タグ一覧 */}
        {store.tags && store.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {store.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200/80"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* ナビ＆アクションボタン */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => onShowRoute(store)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500/15 px-4 py-3.5 text-sm font-extrabold text-sky-900 transition hover:bg-sky-500/20 active:scale-[0.99]"
          >
            <Car className="h-4 w-4" />
            <span>現在地からの車ルート・距離・時間を表示</span>
          </button>

          <a
            href={appleNavUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3.5 text-sm font-extrabold text-white shadow-md transition active:scale-[0.99]"
          >
            <Navigation className="h-4 w-4" />
            <span>Appleマップでナビ開始</span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
              CarPlay対応
            </span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={googleNavUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/85 px-3 py-3 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition hover:bg-white active:scale-95"
            >
              <Navigation className="h-3.5 w-3.5 text-emerald-600" />
              <span>Googleマップナビ</span>
            </a>
            <a
              href={googleSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/85 px-3 py-3 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition hover:bg-white active:scale-95"
            >
              <Search className="h-3.5 w-3.5 text-sky-600" />
              <span>Googleマップ検索</span>
            </a>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={appleSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/85 px-3 py-3 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition hover:bg-white active:scale-95"
            >
              <MapPin className="h-3.5 w-3.5 text-slate-700" />
              <span>Appleマップ検索</span>
            </a>
            <a
              href={store.detail_url || 'https://pspo.jp/'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/85 px-3 py-3 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition hover:bg-white active:scale-95"
            >
              <ExternalLink className="h-3.5 w-3.5 text-slate-700" />
              <span>公式サイト詳細</span>
            </a>
          </div>
        </div>
      </div>
    </FloatingModal>
  );
}
