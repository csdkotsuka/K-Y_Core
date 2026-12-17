import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Cloud,
  Gem,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ConsultingGuideSection } from './ConsultingGuideSection';
import { FloatingModal } from './FloatingModal';
import {
  BIZ_ITEMS,
  CYCLE_MISSIONS,
  FLOW_ITEMS,
  REEL_TEMPLATES,
  createBijiriSampleState,
  createEmptyConsultingState,
} from '../lib/consultingData';
import type {
  ConsultingLogItem,
  ConsultingProductState,
  ConsultingReelsState,
  ConsultingStudioState,
  ConsultingTab,
  MindsetLevel,
} from '../types/consulting';

interface ConsultingViewProps {
  tab: ConsultingTab;
  onSelectTab: (tab: ConsultingTab) => void;
  state: ConsultingStudioState;
  savingState: 'idle' | 'saving' | 'saved' | 'error';
  onChangeState: (next: ConsultingStudioState) => void;
}

const LOG_TYPES = [
  'お客様の生の言葉',
  '思い込み打破',
  '行動した結果',
  '意識の変化',
];

function getTodayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function ConsultingView({
  tab,
  onSelectTab,
  state,
  savingState,
  onChangeState,
}: ConsultingViewProps) {
  const [coachPage, setCoachPage] = useState(0);
  const [pdPage, setPdPage] = useState(0);
  const [reelPage, setReelPage] = useState(0);
  const [reelRange, setReelRange] = useState(0);
  const prevTabRef = useRef<ConsultingTab>('coaching');

  const handleToggleGuide = () => {
    if (tab === 'guide') {
      onSelectTab(prevTabRef.current === 'guide' ? 'coaching' : prevTabRef.current);
    } else {
      prevTabRef.current = tab;
      onSelectTab('guide');
    }
  };

  const bizThemes = useMemo(
    () => Array.from(new Set(BIZ_ITEMS.map((i) => i.theme))),
    []
  );
  const flowStages = useMemo(
    () => Array.from(new Set(FLOW_ITEMS.map((i) => i.stage))),
    []
  );
  const [activeBizTheme, setActiveBizTheme] = useState(bizThemes[0]);
  const [activeFlowStage, setActiveFlowStage] = useState(flowStages[0]);

  const [logDate, setLogDate] = useState(getTodayYmd);
  const [logType, setLogType] = useState(LOG_TYPES[0]);
  const [logText, setLogText] = useState('');

  const [sampleModalOpen, setSampleModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const bizDoneCount = useMemo(
    () => BIZ_ITEMS.filter((i) => state.bizCheck[i.id]?.checked).length,
    [state.bizCheck]
  );
  const flowDoneCount = useMemo(
    () => FLOW_ITEMS.filter((i) => state.flowCheck[i.id]?.checked).length,
    [state.flowCheck]
  );
  const adoptedReelsCount = useMemo(
    () => Object.values(state.reels.items || {}).filter((x) => x?.adopted).length,
    [state.reels.items]
  );
  const postedReelsCount = useMemo(
    () => Object.values(state.reels.items || {}).filter((x) => x?.posted).length,
    [state.reels.items]
  );
  const logsCount = state.coaching.logs.length;

  const updateCoaching = (patch: Partial<ConsultingStudioState['coaching']>) => {
    onChangeState({
      ...state,
      coaching: {
        ...state.coaching,
        ...patch,
      },
    });
  };

  const updateProduct = (patch: Partial<ConsultingProductState>) => {
    onChangeState({
      ...state,
      product: {
        ...state.product,
        ...patch,
      },
    });
  };

  const updateReels = (patch: Partial<ConsultingReelsState>) => {
    onChangeState({
      ...state,
      reels: {
        ...state.reels,
        ...patch,
      },
    });
  };

  const handleAddLog = () => {
    const trimmed = logText.trim();
    if (!trimmed) return;
    const newLog: ConsultingLogItem = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: logDate || getTodayYmd(),
      type: logType,
      text: trimmed,
      createdAt: Date.now(),
    };
    updateCoaching({
      logs: [newLog, ...state.coaching.logs],
    });
    setLogText('');
  };

  const handleDeleteLog = (id: string) => {
    updateCoaching({
      logs: state.coaching.logs.filter((l) => l.id !== id),
    });
  };

  const handleSyncToReels = () => {
    const p = state.product;
    const nextReels: ConsultingReelsState = { ...state.reels };
    if (p.targetWho) nextReels.target = p.targetWho.split('。')[0];
    if (p.backProduct || p.frontProduct) {
      nextReels.product = p.backProduct || p.frontProduct;
    }
    if (p.painDeep || p.painSurface) {
      nextReels.pain = (p.painDeep || p.painSurface).split('。')[0];
    }
    if (p.benefit || p.after) {
      nextReels.future = (p.benefit || p.after).split('。')[0];
    }
    if (p.marketMyth) nextReels.myth = p.marketMyth;
    if (p.strengthPast || p.strengthNow) {
      nextReels.exp = (p.strengthPast || p.strengthNow).split('。')[0];
    }
    onChangeState({
      ...state,
      reels: nextReels,
    });
    onSelectTab('reels');
    setReelPage(0);
  };

  const activeMission =
    CYCLE_MISSIONS[state.coaching.cycleIndex] || CYCLE_MISSIONS[0];

  const simGoal = Math.max(1, state.coaching.simGoal || 300000);
  const simLowPrice = Math.max(1, state.coaching.simLowPrice || 1000);
  const simHighPrice = Math.max(1, state.coaching.simHighPrice || 150000);
  const simLowCount = Math.ceil(simGoal / simLowPrice);
  const simHighCount = Math.ceil(simGoal / simHighPrice);

  const bizLowestTheme = useMemo(() => {
    let lowest = bizThemes[0];
    let lowestScore = 999;
    for (const theme of bizThemes) {
      const done = BIZ_ITEMS.filter(
        (i) => i.theme === theme && state.bizCheck[i.id]?.checked
      ).length;
      if (done < lowestScore) {
        lowestScore = done;
        lowest = theme;
      }
    }
    return lowest;
  }, [bizThemes, state.bizCheck]);

  const flowLowestStage = useMemo(() => {
    let lowest = flowStages[0];
    let lowestScore = 999;
    for (const stage of flowStages) {
      const done = FLOW_ITEMS.filter(
        (i) => i.stage === stage && state.flowCheck[i.id]?.checked
      ).length;
      if (done < lowestScore) {
        lowestScore = done;
        lowest = stage;
      }
    }
    return lowest;
  }, [flowStages, state.flowCheck]);

  return (
    <div className="space-y-4">
      {/* 進捗＆ツールバー */}
      <section className="liquid-glass rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold">
            <Cloud className="h-3.5 w-3.5 text-sky-600" />
            <span
              className={
                savingState === 'error'
                  ? 'text-rose-600'
                  : savingState === 'saving'
                    ? 'text-amber-600'
                    : 'text-emerald-700'
              }
            >
              {savingState === 'saving'
                ? 'Firebase保存中...'
                : savingState === 'error'
                  ? '保存エラー'
                  : 'Firebase同期済み'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={handleToggleGuide}
              aria-pressed={tab === 'guide'}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                tab === 'guide'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-sky-500/12 text-sky-800 hover:bg-sky-500/20'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>使いかた</span>
            </button>
            <button
              type="button"
              onClick={() => setSampleModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white shadow-xs transition active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>美尻体操モデル</span>
            </button>
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              aria-label="入力内容を初期化"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/5 text-slate-600 transition active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <button
            type="button"
            onClick={() => onSelectTab('bizcheck')}
            className="rounded-2xl bg-white/75 px-2 py-2 transition active:scale-95"
          >
            <div className="text-[10px] font-bold text-slate-500">設計</div>
            <div className="text-sm font-black text-slate-900">
              {bizDoneCount}/25
            </div>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('flowcheck')}
            className="rounded-2xl bg-white/75 px-2 py-2 transition active:scale-95"
          >
            <div className="text-[10px] font-bold text-slate-500">導線</div>
            <div className="text-sm font-black text-slate-900">
              {flowDoneCount}/25
            </div>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('reels')}
            className="rounded-2xl bg-white/75 px-2 py-2 transition active:scale-95"
          >
            <div className="text-[10px] font-bold text-slate-500">リール</div>
            <div className="text-sm font-black text-slate-900">
              {adoptedReelsCount}本
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectTab('coaching');
              setCoachPage(2);
            }}
            className="rounded-2xl bg-white/75 px-2 py-2 transition active:scale-95"
          >
            <div className="text-[10px] font-bold text-slate-500">ログ</div>
            <div className="text-sm font-black text-slate-900">{logsCount}件</div>
          </button>
        </div>
      </section>

      {/* ==================== TAB: 使いかた ==================== */}
      {tab === 'guide' && (
        <ConsultingGuideSection
          onSelectTab={onSelectTab}
          onOpenSampleModal={() => setSampleModalOpen(true)}
          onBack={handleToggleGuide}
        />
      )}

      {/* ==================== TAB 1: 2週間コーチング ==================== */}
      {tab === 'coaching' && (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {[
              '1-1 テーマ＆約束',
              '1-2 意識＆算数',
              '1-3 気づきログ',
            ].map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setCoachPage(idx)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition active:scale-95 ${
                  coachPage === idx
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white/75 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {coachPage === 0 && (
            <section className="liquid-glass rounded-3xl p-5 space-y-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  🌱 2週間フィールドワーク・テーマ
                </h2>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  1回15分でテーマを決め、次の2週間で現実の反応を拾います。
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {CYCLE_MISSIONS.map((m, idx) => {
                  const active = state.coaching.cycleIndex === idx;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateCoaching({ cycleIndex: idx })}
                      className={`rounded-2xl border p-3 text-left transition active:scale-[0.98] ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                          : 'border-slate-200/80 bg-white/80 text-slate-800'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-extrabold ${
                          active ? 'text-sky-300' : 'text-slate-400'
                        }`}
                      >
                        {m.tag}
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold">{m.title}</div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-sky-500/12 p-4 text-sky-950">
                <div className="text-xs font-black text-sky-800">
                  🎯 {activeMission.tag}：{activeMission.title}
                </div>
                <p className="mt-1 text-sm font-semibold leading-relaxed">
                  {activeMission.mission}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
                  今回の2週間で「現実世界で試す・観察する約束」
                </label>
                <textarea
                  rows={3}
                  value={state.coaching.fieldCommitment}
                  onChange={(e) =>
                    updateCoaching({ fieldCommitment: e.target.value })
                  }
                  placeholder="例：12/22の美尻体操で、参加者に『本当は何が一番気がかりか』を3人から聞き出す"
                  className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setCoachPage(1)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white transition active:scale-95"
                >
                  <span>次へ：意識点検＆算数</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {coachPage === 1 && (
            <div className="space-y-4">
              <section className="liquid-glass rounded-3xl p-5 space-y-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    🔥 意識レベル点検（NEO × Happy式）
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    ノウハウの前に、今の自分の向き合い方を整えます。
                  </p>
                </div>

                <div className="space-y-2">
                  {(
                    [
                      {
                        val: 'C' as MindsetLevel,
                        title: 'C：恐れ多い・様子見',
                        desc: '「私なんてまだ…」と受け身な状態',
                        color: 'text-rose-600',
                      },
                      {
                        val: 'B' as MindsetLevel,
                        title: 'B：我流・回収思考',
                        desc: '目先の損得や自己流に固執する状態',
                        color: 'text-amber-600',
                      },
                      {
                        val: 'A' as MindsetLevel,
                        title: 'A：主人公・自責',
                        desc: '現実で試し、結果が出るまで改善する',
                        color: 'text-emerald-600',
                      },
                    ] as const
                  ).map((item) => {
                    const selected = state.coaching.mindsetLevel === item.val;
                    return (
                      <button
                        key={item.val}
                        type="button"
                        onClick={() => updateCoaching({ mindsetLevel: item.val })}
                        className={`w-full rounded-2xl border-2 p-3.5 text-left transition active:scale-[0.99] ${
                          selected
                            ? 'border-slate-900 bg-white shadow-sm'
                            : 'border-slate-200/70 bg-white/65'
                        }`}
                      >
                        <div className={`text-sm font-black ${item.color}`}>
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-xs font-semibold text-slate-600">
                          {item.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
                    手放すべき「言い訳・思い込み」を1つ書く
                  </label>
                  <textarea
                    rows={2}
                    value={state.coaching.mindsetBlock}
                    onChange={(e) =>
                      updateCoaching({ mindsetBlock: e.target.value })
                    }
                    placeholder="例：『まとまった時間が取れたらやる』『1,000円の体験だから単発で十分』を手放す"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
              </section>

              <section className="liquid-glass rounded-3xl p-5 space-y-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    🧮 薄利多売脱却シミュレーター
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    「集客より先に商品設計」が必要な理由を数字で確認します。
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-slate-600">
                      目標月収（円）
                    </label>
                    <input
                      type="number"
                      step={50000}
                      value={state.coaching.simGoal}
                      onChange={(e) =>
                        updateCoaching({ simGoal: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold text-slate-900 outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-slate-600">
                      今の単発単価（円）
                    </label>
                    <input
                      type="number"
                      step={500}
                      value={state.coaching.simLowPrice}
                      onChange={(e) =>
                        updateCoaching({
                          simLowPrice: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold text-slate-900 outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-slate-600">
                    伴走商品（バックエンド）単価（円）
                  </label>
                  <input
                    type="number"
                    step={10000}
                    value={state.coaching.simHighPrice}
                    onChange={(e) =>
                      updateCoaching({
                        simHighPrice: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-rose-500/12 p-3.5 text-rose-900">
                    <div className="text-xs font-extrabold">今のまま</div>
                    <div className="mt-1 text-2xl font-black">
                      {simLowCount.toLocaleString('ja-JP')} 人/月
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold">
                      {simLowCount >= 30
                        ? '集客・提供だけで疲弊'
                        : '変化が小さく継続しにくい'}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-emerald-500/12 p-3.5 text-emerald-900">
                    <div className="text-xs font-extrabold">商品設計後</div>
                    <div className="mt-1 text-2xl font-black">
                      {simHighCount.toLocaleString('ja-JP')} 人/月
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold">
                      深く伴走できる
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setCoachPage(0)}
                    className="inline-flex items-center gap-1 rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs font-extrabold text-slate-700"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>戻る</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoachPage(2)}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white"
                  >
                    <span>次へ：気づきログ</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </section>
            </div>
          )}

          {coachPage === 2 && (
            <div className="space-y-4">
              <section className="liquid-glass rounded-3xl p-5 space-y-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    📓 今日の気づきを記録する
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    リアルな場で拾った「お客様の生の言葉」や「自分の変化」を1行残します。
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <label className="mb-1 block text-xs font-extrabold text-slate-600">
                      日付
                    </label>
                    <input
                      type="date"
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-slate-900"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="mb-1 block text-xs font-extrabold text-slate-600">
                      種類
                    </label>
                    <select
                      value={logType}
                      onChange={(e) => setLogType(e.target.value)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-slate-900"
                    >
                      {LOG_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={logText}
                  onChange={(e) => setLogText(e.target.value)}
                  placeholder="例：『腰が痛い』より『孫を抱っこできなくなるのが怖い』と言っていた！"
                  className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                />

                <button
                  type="button"
                  onClick={handleAddLog}
                  disabled={!logText.trim()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-3.5 text-base font-extrabold text-white transition active:scale-[0.99] disabled:opacity-40"
                >
                  <Plus className="h-5 w-5" />
                  <span>気づきを保存</span>
                </button>
              </section>

              <section className="liquid-glass rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-slate-900">
                    📜 蓄積された気づきログ（{logsCount}件）
                  </h3>
                </div>
                {state.coaching.logs.length === 0 ? (
                  <p className="text-sm font-semibold text-slate-500">
                    まだログがありません。上の欄から記録してみましょう。
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {state.coaching.logs.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-2xl bg-white/85 p-3.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-500">
                          <span>
                            {item.date.replace(/-/g, '/')} ｜ {item.type}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteLog(item.id)}
                            aria-label="ログを削除"
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm font-semibold text-slate-900">
                          {item.text}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setCoachPage(1)}
                    className="inline-flex items-center gap-1 rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs font-extrabold text-slate-700"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>戻る</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTab('product')}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white"
                  >
                    <span>次へ：商品設計 4D＋Y</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: 商品設計 4D+Y ==================== */}
      {tab === 'product' && (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {['1 強み', '2 対象', '3 未来', '4 4D＋Y'].map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setPdPage(idx)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition active:scale-95 ${
                  pdPage === idx
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white/75 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <section className="liquid-glass rounded-3xl p-5 space-y-4">
            {pdPage === 0 && (
              <>
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    STEP 1｜強みを見つける
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    新しい資格は不要。すでに持っている経験の中に原石があります。
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    ① 過去の経験（乗り越えたこと・痛感したこと）
                  </label>
                  <textarea
                    rows={3}
                    value={state.product.strengthPast}
                    onChange={(e) =>
                      updateProduct({ strengthPast: e.target.value })
                    }
                    placeholder="例：理学療法士として、歩けなくなってから苦労する方を多く診て予防の大切さを痛感した"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    ② 現在の能力（人より簡単にできること）
                  </label>
                  <textarea
                    rows={3}
                    value={state.product.strengthNow}
                    onChange={(e) =>
                      updateProduct({ strengthNow: e.target.value })
                    }
                    placeholder="例：運動が苦手な人の体のクセを見抜き、楽しく続く簡単な体操に落とし込める"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    ③ 他者からの評価（感謝されたこと・褒められたこと）
                  </label>
                  <textarea
                    rows={2}
                    value={state.product.strengthOther}
                    onChange={(e) =>
                      updateProduct({ strengthOther: e.target.value })
                    }
                    placeholder="例：『先生の指導は優しくて分かりやすい！これなら続けられそう』"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-extrabold text-slate-400">
                    1 / 4
                  </span>
                  <button
                    type="button"
                    onClick={() => setPdPage(1)}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white"
                  >
                    <span>次へ：ターゲット</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}

            {pdPage === 1 && (
              <>
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    STEP 2｜ターゲットを一人に絞る
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    「誰でも」は誰にも届きません。日常の言葉・本音まで掘ります。
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    どんな人か？（年齢・職業・日常の生活風景）
                  </label>
                  <textarea
                    rows={3}
                    value={state.product.targetWho}
                    onChange={(e) =>
                      updateProduct({ targetWho: e.target.value })
                    }
                    placeholder="例：松山市周辺の50〜70代女性。運動が苦手でジムは続かなかったが、最近つまずきやすさを感じている"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    表面的な悩み
                  </label>
                  <textarea
                    rows={2}
                    value={state.product.painSurface}
                    onChange={(e) =>
                      updateProduct({ painSurface: e.target.value })
                    }
                    placeholder="例：お尻が垂れた、姿勢が悪い"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    本音の悩み（夜・鏡の前で思うこと）
                  </label>
                  <textarea
                    rows={2}
                    value={state.product.painDeep}
                    onChange={(e) =>
                      updateProduct({ painDeep: e.target.value })
                    }
                    placeholder="例：このまま自分の足で歩けなくなったらどうしよう…"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    穴埋め一文（誰の・何を・強みで）
                  </label>
                  <textarea
                    rows={3}
                    value={state.product.targetSentence}
                    onChange={(e) =>
                      updateProduct({ targetSentence: e.target.value })
                    }
                    placeholder="私は【〇〇な人】の【〇〇な悩み】を解決するために、【〇〇という強み】を活かします"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setPdPage(0)}
                    className="inline-flex items-center gap-1 rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs font-extrabold text-slate-700"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>戻る</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdPage(2)}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white"
                  >
                    <span>次へ：ゴール＆はしご</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}

            {pdPage === 2 && (
              <>
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    STEP 3｜ゴール＆商品のはしご
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    お客様が欲しいのは「体操（手段）」ではなく「その先の未来」です。
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-slate-600">
                      今の状態（Before）
                    </label>
                    <textarea
                      rows={2}
                      value={state.product.before}
                      onChange={(e) => updateProduct({ before: e.target.value })}
                      placeholder="例：運動が続かず不安"
                      className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-slate-600">
                      理想の状態（After）
                    </label>
                    <textarea
                      rows={2}
                      value={state.product.after}
                      onChange={(e) => updateProduct({ after: e.target.value })}
                      placeholder="例：1日5分で楽に歩ける"
                      className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    その先に得られる未来（ベネフィット）
                  </label>
                  <textarea
                    rows={2}
                    value={state.product.benefit}
                    onChange={(e) => updateProduct({ benefit: e.target.value })}
                    placeholder="例：10年後も自分の足で旅行や買い物に行き、家族と笑顔で過ごせる未来"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    入り口商品（フロント）
                  </label>
                  <input
                    type="text"
                    value={state.product.frontProduct}
                    onChange={(e) =>
                      updateProduct({ frontProduct: e.target.value })
                    }
                    placeholder="例：美尻・美姿勢体験会（1,000円）"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    本命商品（バックエンド）
                  </label>
                  <input
                    type="text"
                    value={state.product.backProduct}
                    onChange={(e) =>
                      updateProduct({ backProduct: e.target.value })
                    }
                    placeholder="例：3ヶ月美姿勢伴走講座（15万円）"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setPdPage(1)}
                    className="inline-flex items-center gap-1 rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs font-extrabold text-slate-700"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>戻る</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdPage(3)}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white"
                  >
                    <span>次へ：逆張り 4D＋Y</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}

            {pdPage === 3 && (
              <>
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    STEP 4｜逆張りコンセプト「4D＋Y」
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">
                    市場の当たり前を覆す訴求と、「なぜあなたか（Why You）」を言語化します。
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    市場の当たり前（みんなが信じている思い込み）
                  </label>
                  <input
                    type="text"
                    value={state.product.marketMyth}
                    onChange={(e) =>
                      updateProduct({ marketMyth: e.target.value })
                    }
                    placeholder="例：筋力をつけるにはキツい筋トレやジム通いが必要"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    逆張り訴求（常識を覆す一言）
                  </label>
                  <textarea
                    rows={3}
                    value={state.product.contrarian}
                    onChange={(e) =>
                      updateProduct({ contrarian: e.target.value })
                    }
                    placeholder="例：キツい筋トレ不要！運動が苦手な50〜70代でも1日5分の『美尻・美姿勢』で一生歩ける体づくり"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-extrabold text-slate-700">
                    Why You?（なぜ「あなた」じゃなきゃダメなのか）
                  </label>
                  <textarea
                    rows={3}
                    value={state.product.whyYou}
                    onChange={(e) => updateProduct({ whyYou: e.target.value })}
                    placeholder="例：リハビリのプロである理学療法士が、痛みや不安に寄り添って安全に伴走できるから"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setPdPage(2)}
                    className="inline-flex items-center gap-1 rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs font-extrabold text-slate-700"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>戻る</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSyncToReels}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white"
                  >
                    <span>🎬 リール20本へ反映</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}
          </section>

          {/* リアルタイム商品設計書（ダークカード） */}
          <section className="rounded-3xl bg-slate-900 p-5 text-white shadow-xl space-y-3">
            <div className="flex items-center gap-2 text-sm font-black text-sky-300">
              <Gem className="h-4 w-4" />
              <span>あなたの商品設計書（自動生成）</span>
            </div>

            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-[11px] font-extrabold text-slate-400">
                逆張りコンセプト（4D＋Y）
              </div>
              <div className="mt-0.5 whitespace-pre-wrap text-sm font-semibold">
                {state.product.contrarian ||
                  state.product.marketMyth ||
                  'STEP 4 で逆張りコンセプトを入力'}
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-[11px] font-extrabold text-slate-400">
                誰の・どんな本音の悩みを救うか
              </div>
              <div className="mt-0.5 whitespace-pre-wrap text-sm font-semibold">
                {[
                  state.product.targetWho,
                  state.product.painDeep ? `【本音】${state.product.painDeep}` : '',
                ]
                  .filter(Boolean)
                  .join('\n') || 'STEP 2 でターゲット・本音を入力'}
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-[11px] font-extrabold text-slate-400">
                手に入る未来（Before → After → Benefit）
              </div>
              <div className="mt-0.5 whitespace-pre-wrap text-sm font-semibold">
                {[
                  state.product.before ? `Before: ${state.product.before}` : '',
                  state.product.after ? `After: ${state.product.after}` : '',
                  state.product.benefit ? `未来: ${state.product.benefit}` : '',
                ]
                  .filter(Boolean)
                  .join('\n') || 'STEP 3 で Before / After / 未来を入力'}
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-[11px] font-extrabold text-slate-400">
                商品のはしご（フロント → バック）
              </div>
              <div className="mt-0.5 whitespace-pre-wrap text-sm font-semibold">
                {[
                  state.product.frontProduct
                    ? `入口: ${state.product.frontProduct}`
                    : '',
                  state.product.backProduct
                    ? `本命: ${state.product.backProduct}`
                    : '',
                ]
                  .filter(Boolean)
                  .join('\n→ ') || '入口商品と本命商品を入力'}
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-[11px] font-extrabold text-slate-400">
                なぜあなたなのか（Why You）
              </div>
              <div className="mt-0.5 whitespace-pre-wrap text-sm font-semibold">
                {state.product.whyYou || 'STEP 4 で Why You を入力'}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSyncToReels}
              className="w-full rounded-2xl bg-white py-3 text-sm font-extrabold text-slate-900 transition active:scale-[0.99]"
            >
              🎬 この設計を「リール20本」へ自動転送
            </button>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: ビジネス設計 25項目診断 ==================== */}
      {tab === 'bizcheck' && (
        <section className="liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                📊 ビジネス設計 25項目診断
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                テーマごとに5問ずつ集中して点検できます
              </p>
            </div>
            <div className="shrink-0 rounded-2xl bg-rose-500/12 px-3 py-1.5 text-right">
              <div className="text-[10px] font-extrabold text-rose-700">
                最優先
              </div>
              <div className="text-xs font-black text-rose-800">
                {bizDoneCount === 25 ? '🎉 全クリア' : bizLowestTheme}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {bizThemes.map((theme) => {
              const gItems = BIZ_ITEMS.filter((i) => i.theme === theme);
              const done = gItems.filter(
                (i) => state.bizCheck[i.id]?.checked
              ).length;
              const pct = Math.round((done / gItems.length) * 100);
              const active = activeBizTheme === theme;
              return (
                <button
                  key={theme}
                  type="button"
                  onClick={() => setActiveBizTheme(theme)}
                  className={`rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${
                    active
                      ? 'border-slate-900 bg-white shadow-sm'
                      : 'border-slate-200/70 bg-white/65'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                    <span className="truncate">{theme}</span>
                    <span>
                      {done}/{gItems.length}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-slate-900 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <ul className="space-y-3">
            {BIZ_ITEMS.filter((i) => i.theme === activeBizTheme).map((item) => {
              const entry = state.bizCheck[item.id] || {
                checked: false,
                answer: '',
                nextAction: '',
              };
              return (
                <li
                  key={item.id}
                  className={`rounded-2xl border p-4 transition ${
                    entry.checked
                      ? 'border-emerald-400/50 bg-emerald-50/75'
                      : 'border-slate-200/80 bg-white/85'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeState({
                          ...state,
                          bizCheck: {
                            ...state.bizCheck,
                            [item.id]: { ...entry, checked: !entry.checked },
                          },
                        })
                      }
                      aria-label={`No.${item.id} をチェック`}
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${
                        entry.checked
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 bg-white text-transparent'
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-extrabold text-slate-900">
                        No.{item.id}｜{item.title}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-600">
                        基準：{item.criteria}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    <input
                      type="text"
                      value={entry.answer}
                      onChange={(e) =>
                        onChangeState({
                          ...state,
                          bizCheck: {
                            ...state.bizCheck,
                            [item.id]: { ...entry, answer: e.target.value },
                          },
                        })
                      }
                      placeholder="自分の答え・現状..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
                    />
                    <input
                      type="text"
                      value={entry.nextAction}
                      onChange={(e) =>
                        onChangeState({
                          ...state,
                          bizCheck: {
                            ...state.bizCheck,
                            [item.id]: { ...entry, nextAction: e.target.value },
                          },
                        })
                      }
                      placeholder="次にやること..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ==================== TAB 4: インスタ導線 25項目診断 ==================== */}
      {tab === 'flowcheck' && (
        <section className="liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                🔗 インスタ導線 25項目診断
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                投稿→プロフ→LINE→相談の詰まりを確認します
              </p>
            </div>
            <div className="shrink-0 rounded-2xl bg-rose-500/12 px-3 py-1.5 text-right">
              <div className="text-[10px] font-extrabold text-rose-700">
                ボトルネック
              </div>
              <div className="text-xs font-black text-rose-800">
                {flowDoneCount === 25 ? '🎉 全クリア' : flowLowestStage}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {flowStages.map((stage) => {
              const gItems = FLOW_ITEMS.filter((i) => i.stage === stage);
              const done = gItems.filter(
                (i) => state.flowCheck[i.id]?.checked
              ).length;
              const pct = Math.round((done / gItems.length) * 100);
              const active = activeFlowStage === stage;
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setActiveFlowStage(stage)}
                  className={`rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${
                    active
                      ? 'border-slate-900 bg-white shadow-sm'
                      : 'border-slate-200/70 bg-white/65'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                    <span className="truncate">{stage}</span>
                    <span>
                      {done}/{gItems.length}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-slate-900 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <ul className="space-y-3">
            {FLOW_ITEMS.filter((i) => i.stage === activeFlowStage).map((item) => {
              const entry = state.flowCheck[item.id] || {
                checked: false,
                memo: '',
                action: '',
              };
              return (
                <li
                  key={item.id}
                  className={`rounded-2xl border p-4 transition ${
                    entry.checked
                      ? 'border-emerald-400/50 bg-emerald-50/75'
                      : 'border-slate-200/80 bg-white/85'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeState({
                          ...state,
                          flowCheck: {
                            ...state.flowCheck,
                            [item.id]: { ...entry, checked: !entry.checked },
                          },
                        })
                      }
                      aria-label={`No.${item.id} をチェック`}
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${
                        entry.checked
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 bg-white text-transparent'
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-extrabold text-slate-900">
                        No.{item.id}｜{item.title}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-600">
                        基準：{item.criteria}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    <input
                      type="text"
                      value={entry.memo}
                      onChange={(e) =>
                        onChangeState({
                          ...state,
                          flowCheck: {
                            ...state.flowCheck,
                            [item.id]: { ...entry, memo: e.target.value },
                          },
                        })
                      }
                      placeholder="現状メモ..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
                    />
                    <input
                      type="text"
                      value={entry.action}
                      onChange={(e) =>
                        onChangeState({
                          ...state,
                          flowCheck: {
                            ...state.flowCheck,
                            [item.id]: { ...entry, action: e.target.value },
                          },
                        })
                      }
                      placeholder="修正アクション..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ==================== TAB 5: リール20本一括作成 ==================== */}
      {tab === 'reels' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {['5-1 材料7項目', '5-2 20案選ぶ', '5-3 仕上げ'].map(
                (label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setReelPage(idx)}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold transition active:scale-95 ${
                      reelPage === idx
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white/75 text-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                )
              )}
            </div>
            <div className="shrink-0 text-[11px] font-extrabold text-slate-600">
              投稿済 {postedReelsCount}/{adoptedReelsCount}
            </div>
          </div>

          {reelPage === 0 && (
            <section className="liquid-glass rounded-3xl p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    🎬 発信の材料7項目
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                    入力すると20パターンのリール案が自動生成されます
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSyncToReels}
                  className="shrink-0 rounded-full bg-slate-900/10 px-3 py-1.5 text-xs font-extrabold text-slate-800"
                >
                  💎 設計から取込
                </button>
              </div>

              {(
                [
                  { key: 'target', label: '1. ターゲット', ph: '例：運動が苦手な50〜70代女性' },
                  { key: 'product', label: '2. 商品・サービス', ph: '例：美尻・美姿勢 いきいき体操' },
                  { key: 'pain', label: '3. いちばん深い悩み', ph: '例：自分の足で歩けなくなる不安' },
                  { key: 'future', label: '4. 理想の未来', ph: '例：いつまでも元気に旅行を楽しめる体' },
                  { key: 'myth', label: '5. よくある思い込み', ph: '例：キツい筋トレやジム通いが必要' },
                  { key: 'exp', label: '6. 自分の経験・実績', ph: '例：理学療法士として多くの体を診た経験' },
                  { key: 'cta', label: '7. 促したい行動（CTA）', ph: '例：プロフィールのLINEから体験会案内を受取る' },
                ] as const
              ).map((f) => (
                <div key={f.key}>
                  <label className="mb-1 block text-xs font-extrabold text-slate-700">
                    {f.label}
                  </label>
                  <input
                    type="text"
                    value={state.reels[f.key]}
                    onChange={(e) => updateReels({ [f.key]: e.target.value })}
                    placeholder={f.ph}
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
              ))}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setReelPage(1)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white"
                >
                  <span>次へ：20案を見る</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {reelPage === 1 && (
            <section className="liquid-glass rounded-3xl p-5 space-y-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  📝 20案から「採用」を選ぶ
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">
                  まずは気になる3本にチェックを入れてみましょう
                </p>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {['No.1〜5', 'No.6〜10', 'No.11〜15', 'No.16〜20'].map(
                  (label, idx) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setReelRange(idx)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                        reelRange === idx
                          ? 'bg-slate-900 text-white'
                          : 'bg-white/80 text-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  )
                )}
              </div>

              <ul className="space-y-2.5">
                {REEL_TEMPLATES.slice(reelRange * 5, reelRange * 5 + 5).map(
                  (tpl) => {
                    const entry = state.reels.items[tpl.no] || {
                      adopted: false,
                      posted: false,
                      title: '',
                      hook: '',
                      cta: '',
                    };
                    return (
                      <li
                        key={tpl.no}
                        className={`rounded-2xl border p-3.5 transition ${
                          entry.adopted
                            ? 'border-l-4 border-slate-900 bg-white'
                            : 'border-slate-200/80 bg-white/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-600">
                            No.{tpl.no} ｜ {tpl.role}
                          </span>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-extrabold text-slate-900">
                            <input
                              type="checkbox"
                              checked={Boolean(entry.adopted)}
                              onChange={(e) =>
                                updateReels({
                                  items: {
                                    ...state.reels.items,
                                    [tpl.no]: {
                                      ...entry,
                                      adopted: e.target.checked,
                                    },
                                  },
                                })
                              }
                              className="h-4 w-4 accent-slate-900"
                            />
                            採用する
                          </label>
                        </div>
                        <div className="mt-2 rounded-xl bg-amber-500/12 px-3 py-2 text-sm font-extrabold text-amber-950">
                          {tpl.gen(state.reels)}
                        </div>
                      </li>
                    );
                  }
                )}
              </ul>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setReelPage(0)}
                  className="inline-flex items-center gap-1 rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs font-extrabold text-slate-700"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>材料に戻る</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReelPage(2)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white"
                >
                  <span>次へ：採用ネタ仕上げ</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {reelPage === 2 && (
            <section className="liquid-glass rounded-3xl p-5 space-y-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  🚀 採用ネタを自分の言葉に仕上げる
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">
                  タイトル・冒頭3秒フック・CTAを整えて投稿しましょう
                </p>
              </div>

              {adoptedReelsCount === 0 ? (
                <div className="rounded-2xl bg-white/75 p-6 text-center text-sm font-bold text-slate-500">
                  まだ採用されたネタがありません。「5-2 20案選ぶ」でチェックを入れてください。
                </div>
              ) : (
                <ul className="space-y-3">
                  {REEL_TEMPLATES.filter(
                    (t) => state.reels.items[t.no]?.adopted
                  ).map((tpl) => {
                    const entry = state.reels.items[tpl.no]!;
                    return (
                      <li
                        key={tpl.no}
                        className={`rounded-2xl border p-4 space-y-2.5 ${
                          entry.posted
                            ? 'border-l-4 border-emerald-500 bg-emerald-50/60'
                            : 'border-l-4 border-slate-900 bg-white/90'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-700">
                            No.{tpl.no} ｜ {tpl.role}
                          </span>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                            <input
                              type="checkbox"
                              checked={Boolean(entry.posted)}
                              onChange={(e) =>
                                updateReels({
                                  items: {
                                    ...state.reels.items,
                                    [tpl.no]: {
                                      ...entry,
                                      posted: e.target.checked,
                                    },
                                  },
                                })
                              }
                              className="h-4 w-4 accent-emerald-600"
                            />
                            投稿済み
                          </label>
                        </div>
                        <div className="text-xs font-semibold text-slate-500">
                          骨子：{tpl.gen(state.reels)}
                        </div>
                        <input
                          type="text"
                          value={entry.title || ''}
                          onChange={(e) =>
                            updateReels({
                              items: {
                                ...state.reels.items,
                                [tpl.no]: { ...entry, title: e.target.value },
                              },
                            })
                          }
                          placeholder="自分用タイトル..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-slate-900"
                        />
                        <input
                          type="text"
                          value={entry.hook || ''}
                          onChange={(e) =>
                            updateReels({
                              items: {
                                ...state.reels.items,
                                [tpl.no]: { ...entry, hook: e.target.value },
                              },
                            })
                          }
                          placeholder="冒頭3秒フック..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-slate-900"
                        />
                        <input
                          type="text"
                          value={entry.cta || ''}
                          onChange={(e) =>
                            updateReels({
                              items: {
                                ...state.reels.items,
                                [tpl.no]: { ...entry, cta: e.target.value },
                              },
                            })
                          }
                          placeholder="CTA..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-slate-900"
                        />
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex justify-start pt-1">
                <button
                  type="button"
                  onClick={() => setReelPage(1)}
                  className="inline-flex items-center gap-1 rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs font-extrabold text-slate-700"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>20案に戻る</span>
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* 美尻体操モデル読込モーダル */}
      <FloatingModal
        open={sampleModalOpen}
        onClose={() => setSampleModalOpen(false)}
        title="モデルケースを読み込む"
      >
        <div className="space-y-4">
          <p className="text-sm font-semibold leading-relaxed text-slate-700">
            『美尻・美姿勢 いきいき体操（大塚和宏さん）』の実践モデルケースを読み込みますか？
            <br />
            <span className="text-xs text-slate-500">
              ※ 現在の入力内容は上書きされ、Firebase に保存されます。
            </span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSampleModalOpen(false)}
              className="flex-1 rounded-2xl bg-slate-900/5 py-3 text-sm font-extrabold text-slate-700"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeState(createBijiriSampleState());
                setSampleModalOpen(false);
              }}
              className="flex-1 rounded-2xl bg-slate-900 py-3 text-sm font-extrabold text-white"
            >
              読み込む
            </button>
          </div>
        </div>
      </FloatingModal>

      {/* 初期化確認モーダル */}
      <FloatingModal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="入力内容を初期化"
      >
        <div className="space-y-4">
          <p className="text-sm font-semibold leading-relaxed text-slate-700">
            実践スタジオのすべての入力内容とログを空の状態にリセットしますか？
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="flex-1 rounded-2xl bg-slate-900/5 py-3 text-sm font-extrabold text-slate-700"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeState(createEmptyConsultingState());
                setResetModalOpen(false);
              }}
              className="flex-1 rounded-2xl bg-rose-600 py-3 text-sm font-extrabold text-white"
            >
              初期化する
            </button>
          </div>
        </div>
      </FloatingModal>
    </div>
  );
}
