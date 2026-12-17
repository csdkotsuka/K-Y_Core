import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clapperboard,
  ClipboardCheck,
  Cloud,
  Gem,
  GitBranch,
  RotateCcw,
  Sparkles,
  Sprout,
} from 'lucide-react';
import type { ConsultingTab } from '../types/consulting';

interface ConsultingGuideSectionProps {
  onSelectTab: (tab: ConsultingTab) => void;
  onOpenSampleModal: () => void;
  onBack: () => void;
}

const STUDIO_STEPS: Array<{
  step: string;
  tab: ConsultingTab;
  tabLabel: string;
  title: string;
  subtitle: string;
  points: string[];
  icon: typeof Sprout;
  accentBg: string;
  accentText: string;
}> = [
  {
    step: 'STEP 1',
    tab: 'coaching',
    tabLabel: '実践タブを開く',
    title: '実践（2週間コーチング）',
    subtitle: 'セミナーの「2週間フィールドワーク」を体感する場所',
    points: [
      '「テーマ＆約束」で次の2週間に現実世界で試すことを1つ宣言',
      '「意識＆算数」でC/B/Aの向き合い方と、目標月収に必要な人数を確認',
      '「気づきログ」にお客様の生の言葉や思い込み打破をメモ',
    ],
    icon: Sprout,
    accentBg: 'bg-emerald-500/12',
    accentText: 'text-emerald-700',
  },
  {
    step: 'STEP 2',
    tab: 'product',
    tabLabel: '商品タブを開く',
    title: '商品（商品設計 4D+Y）',
    subtitle: '集客の前に「誰の何をどう変えるか」を4段階で言語化',
    points: [
      '強みの棚卸し → ターゲット → 未来&商品 → 常識破壊&理由の順に記入',
      '最後の「リール7項目に自動反映」ボタンでネタ作成へそのまま連携',
    ],
    icon: Gem,
    accentBg: 'bg-amber-500/12',
    accentText: 'text-amber-700',
  },
  {
    step: 'STEP 3',
    tab: 'bizcheck',
    tabLabel: '診断タブを開く',
    title: '診断（ビジネス設計 25項目）',
    subtitle: '事業の土台を5領域×5項目＝全25項目でセルフチェック',
    points: [
      '一番スコアが低い領域が「優先して見直す場所」として自動で表示',
      '未達成の項目に「次の一手」を書き残して、2週間ごとに穴を埋める',
    ],
    icon: ClipboardCheck,
    accentBg: 'bg-sky-500/12',
    accentText: 'text-sky-700',
  },
  {
    step: 'STEP 4',
    tab: 'flowcheck',
    tabLabel: '導線タブを開く',
    title: '導線（インスタ導線 25項目）',
    subtitle: '投稿 → プロフ → LINE → 教育 → 相談の詰まりを発見',
    points: [
      '5つの流れごとにチェックし、お客様が離脱しているポイントを特定',
      '優先ステージから「今日直す1つ」を決めて実行する',
    ],
    icon: GitBranch,
    accentBg: 'bg-indigo-500/12',
    accentText: 'text-indigo-700',
  },
  {
    step: 'STEP 5',
    tab: 'reels',
    tabLabel: 'リールタブを開く',
    title: 'リール（20本一括作成）',
    subtitle: '7つの軸を入れるだけで20パターンの切り口を自動生成',
    points: [
      '商品設計から自動反映した7項目をもとに、20案のネタを一覧生成',
      '使いたい案を「採用」し、フックとCTAを整えて投稿＆検証',
    ],
    icon: Clapperboard,
    accentBg: 'bg-rose-500/12',
    accentText: 'text-rose-700',
  },
];

export function ConsultingGuideSection({
  onSelectTab,
  onOpenSampleModal,
  onBack,
}: ConsultingGuideSectionProps) {
  return (
    <div className="space-y-4">
      {/* イントロカード */}
      <section className="liquid-glass rounded-3xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/12 px-3 py-1 text-xs font-extrabold text-sky-800">
              <BookOpen className="h-3.5 w-3.5" />
              <span>実践スタジオの使いかた</span>
            </div>
            <h2 className="pt-1 text-xl font-black text-slate-900">
              セミナーに参加したように、手を動かして体験する
            </h2>
          </div>
        </div>

        <p className="text-sm font-semibold leading-relaxed text-slate-700">
          実践スタジオは、セミナーで学ぶ「マインド・商品設計・導線・発信」のワークを、
          自分のビジネスに合わせてそのまま実践できる体験型ノートです。
          <br />
          聞くだけで終わらせず、
          <span className="font-extrabold text-slate-900">
            1日10〜15分・2週間サイクル
          </span>
          で現実の反応を拾いながら育てていきます。
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenSampleModal}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-95"
          >
            <Sparkles className="h-4 w-4" />
            <span>美尻体操モデルで体験する</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 px-4 py-3 text-sm font-extrabold text-slate-700 transition active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>元の画面に戻る</span>
          </button>
        </div>
      </section>

      {/* まずはモデルで試す案内 */}
      <section className="liquid-glass rounded-3xl p-5 space-y-3">
        <h3 className="text-base font-black text-slate-900">
          💡 迷ったら最初に「美尻体操モデル」を読み込もう
        </h3>
        <p className="text-sm font-semibold leading-relaxed text-slate-700">
          白紙から書き始めるのが難しいときは、上部の
          <span className="mx-1 inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-extrabold text-white">
            <Sparkles className="h-3 w-3" />
            美尻体操モデル
          </span>
          を押してみてください。全タブに実例が入り、セミナーの模範解答を見ながら参加する感覚がつかめます。
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Cloud className="h-3.5 w-3.5 text-sky-600" />
            入力内容は自動でFirebaseに保存
          </span>
          <span className="inline-flex items-center gap-1">
            <RotateCcw className="h-3.5 w-3.5 text-slate-600" />
            右上のリセットでいつでも白紙に戻せます
          </span>
        </div>
      </section>

      {/* 5ステップの流れ */}
      <section className="space-y-3">
        <div className="px-1">
          <h3 className="text-base font-black text-slate-900">
            🧭 下部バーの左から順に進める 5ステップ
          </h3>
          <p className="mt-0.5 text-xs font-semibold text-slate-500">
            気になるステップのボタンから、そのまま作業画面へ移動できます。
          </p>
        </div>

        {STUDIO_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.tab}
              className="liquid-glass rounded-3xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.accentBg} ${item.accentText}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className={`text-[11px] font-black ${item.accentText}`}>
                      {item.step}
                    </div>
                    <h4 className="text-base font-black text-slate-900">
                      {item.title}
                    </h4>
                  </div>
                </div>
              </div>

              <p className="text-sm font-bold text-slate-800">{item.subtitle}</p>

              <ul className="space-y-1.5 text-sm font-semibold leading-relaxed text-slate-600">
                {item.points.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onSelectTab(item.tab)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white/90 px-4 py-2.5 text-sm font-extrabold text-slate-800 shadow-xs transition active:scale-95"
                >
                  <span>{item.tabLabel}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* おすすめの回し方 */}
      <section className="liquid-glass rounded-3xl p-5 space-y-3">
        <h3 className="text-base font-black text-slate-900">
          🔁 無理なく続く「2週間サイクル」の回し方
        </h3>
        <ol className="space-y-2 text-sm font-semibold leading-relaxed text-slate-700">
          <li>
            <span className="font-black text-slate-900">1. 決める：</span>
            「実践」タブで今後2週間の約束を1つだけ書く
          </li>
          <li>
            <span className="font-black text-slate-900">2. 拾う：</span>
            現場やSNSで聞いたお客様の言葉を「気づきログ」に残す
          </li>
          <li>
            <span className="font-black text-slate-900">3. 整える：</span>
            「商品」「診断」「導線」を少しずつ更新し、リールで反応を見る
          </li>
        </ol>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => onSelectTab('coaching')}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-3.5 text-sm font-extrabold text-white shadow-sm transition active:scale-95"
          >
            <Sprout className="h-4 w-4" />
            <span>STEP 1「実践」から始める</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
