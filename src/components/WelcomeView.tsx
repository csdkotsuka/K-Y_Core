import {
  BookOpen,
  Calculator,
  Calendar,
  CheckSquare,
  ChevronRight,
  Compass,
  FileText,
  FolderOpen,
  Heart,
  Images,
  MapPin,
  MessageCircle,
  Settings,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { AppModuleId } from '../types/accounting';
import type { UserAvatarRole } from '../lib/userProfileService';
import {
  formatMoodRelativeTime,
  getMoodImagePath,
  getMoodOption,
  isMoodEntryActive,
  type MoodStatusState,
} from '../lib/moodService';

interface WelcomeViewProps {
  userRole: UserAvatarRole;
  moduleBadges: Partial<Record<AppModuleId, string>>;
  onNavigate: (mod: AppModuleId) => void;
  moodStatus: MoodStatusState;
  onOpenMoodModal: () => void;
}

interface WelcomeFeatureItem {
  id: AppModuleId;
  title: string;
  description: string;
  icon: LucideIcon;
}

const WELCOME_FEATURES: WelcomeFeatureItem[] = [
  {
    id: 'accounting',
    title: '収支・会計',
    description: 'レシート読取や日々の収支記録、確定申告・法人管理ができます',
    icon: Calculator,
  },
  {
    id: 'invoice',
    title: '請求書',
    description: '宛先や明細を登録して、請求書PDFの作成・保存ができます',
    icon: FileText,
  },
  {
    id: 'todo',
    title: 'ふたりToDo',
    description: '買い物ややることをふたりで共有し、完了管理ができます',
    icon: CheckSquare,
  },
  {
    id: 'wishlist',
    title: 'ウィッシュリスト',
    description: '欲しいモノ・行きたい場所・チケットをまとめて管理できます',
    icon: Heart,
  },
  {
    id: 'shared_space',
    title: '共有スペース',
    description: '大事なメモやリンク、ファイルを見やすく整理・共有できます',
    icon: FolderOpen,
  },
  {
    id: 'calendar',
    title: 'カレンダー',
    description: 'iCloudカレンダーと連携してふたりの予定を確認・追加できます',
    icon: Calendar,
  },
  {
    id: 'album',
    title: 'アルバム',
    description: 'ふたりの写真や思い出をイベントごとに残して見返せます',
    icon: Images,
  },
  {
    id: 'messages',
    title: 'メッセージ',
    description: 'スタンプや画像・ファイル送信、既読確認ができるチャットです',
    icon: MessageCircle,
  },
  {
    id: 'meals',
    title: '食事・カロリー',
    description: '食べたものの写真からAIがカロリーと栄養素を計算・日毎集計します',
    icon: Utensils,
  },
  {
    id: 'pspo',
    title: 'P・SPOナビ',
    description: '店舗マップ検索や経路案内、P・SPO検定クイズが使えます',
    icon: MapPin,
  },
  {
    id: 'consulting',
    title: '実践スタジオ',
    description: 'セミナー実践や商品設計、2週間の行動ログを記録できます',
    icon: Compass,
  },
  {
    id: 'guide',
    title: 'Mac & iPhoneガイド',
    description: 'よく使う設定やショートカット、困ったときの確認ガイドです',
    icon: BookOpen,
  },
  {
    id: 'passkey_hub',
    title: '設定',
    description: 'Passkey管理や背景・キャラ表示切替、アプリの更新ができます',
    icon: Settings,
  },
];

/**
 * アプリ起動時に最初に開く落ち着いたウェルカムページ
 */
export function WelcomeView({
  userRole,
  moduleBadges,
  onNavigate,
  moodStatus,
  onOpenMoodModal,
}: WelcomeViewProps) {
  const greetingName = userRole === 'yu' ? 'ゆう' : 'かずひろ';
  const partnerRole: UserAvatarRole = userRole === 'yu' ? 'kazuhiro' : 'yu';

  return (
    <div className="space-y-4">
      {/* 控えめなウェルカムヘッダーカード */}
      <section className="liquid-glass rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <div className="shrink-0 overflow-hidden rounded-2xl border border-slate-200/70 bg-white/90 p-1.5 shadow-xs">
            <img
              src="/welcome-couple.png"
              alt="かずひろ＆ゆうこりん"
              className="h-18 w-18 object-contain sm:h-20 sm:w-20"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-500">
              こんにちは、{greetingName}さん
            </div>
            <h2 className="mt-0.5 text-lg font-black tracking-tight text-slate-900 sm:text-xl">
              かずひろ＆ゆうアプリ
            </h2>
          </div>
        </div>

        {/* ふたりの今の気分・調子（タップで登録・履歴モーダルを開く） */}
        <button
          type="button"
          onClick={onOpenMoodModal}
          className="grid w-full grid-cols-2 gap-2 text-left transition active:scale-[0.99]"
        >
          {([userRole, partnerRole] as const).map((role) => {
            const raw = moodStatus.current[role];
            const active = isMoodEntryActive(raw) ? raw : null;
            const opt = active ? getMoodOption(active.moodId) : undefined;
            const name = role === 'yu' ? 'ゆう' : 'かずひろ';
            const avatar = role === 'yu' ? '/avatar-yu.png' : '/avatar-kazuhiro.png';
            return (
              <div
                key={role}
                className={`flex items-center gap-2 rounded-2xl px-3 py-2 ${
                  opt ? `${opt.bgClass} ring-1 ${opt.ringClass}` : 'bg-white/65'
                }`}
              >
                <img
                  src={active ? getMoodImagePath(role, active.moodId) : avatar}
                  alt={name}
                  className="h-10 w-10 shrink-0 rounded-full border border-white bg-white object-cover shadow-2xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-extrabold text-slate-500">
                      {name}
                    </span>
                    {active && (
                      <span className="text-[9px] font-semibold text-slate-400">
                        {formatMoodRelativeTime(active.updatedAt)}
                      </span>
                    )}
                  </div>
                  {opt ? (
                    <div className={`truncate text-xs font-extrabold ${opt.textClass}`}>
                      {opt.label}
                    </div>
                  ) : (
                    <div className="text-[11px] font-bold text-slate-400">
                      {role === userRole ? '気分を入力する' : 'まだ未入力'}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </button>
      </section>

      {/* できること一覧 */}
      <section className="space-y-2.5">
        <div className="px-1 text-xs font-extrabold tracking-wide text-slate-500">
          このアプリでできること
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {WELCOME_FEATURES.filter(
            (item) => item.id !== 'meals' || userRole === 'kazuhiro'
          ).map((item) => {
            const Icon = item.icon;
            const badge = moduleBadges[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="liquid-glass flex items-center gap-3 rounded-2xl p-3.5 text-left transition hover:bg-white/80 active:scale-[0.99]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900/5 text-slate-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-extrabold text-slate-900">
                      {item.title}
                    </span>
                    {badge && (
                      <span className="shrink-0 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                        {badge}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
