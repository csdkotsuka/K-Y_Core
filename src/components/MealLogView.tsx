import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Flame,
  MapPin,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { MealCalendarView } from './MealCalendarView';
import { MealChartsView } from './MealChartsView';
import { MealWeeklyReviewView } from './MealWeeklyReviewView';
import { aggregateDailyNutrition, getTodayJstYmd } from '../lib/mealService';
import {
  DEFAULT_DAILY_GOALS,
  MEAL_PERSON_LABELS,
  MEAL_TYPE_LABELS,
  type MealLogRecord,
  type MealPerson,
  type MealTab,
  type MealType,
} from '../types/meal';

interface MealLogViewProps {
  activeTab: MealTab;
  onSelectTab: (tab: MealTab) => void;
  logs: MealLogRecord[];
  selectedDate: string;
  onSelectDate: (ymd: string) => void;
  selectedPerson: MealPerson;
  onSelectPerson: (person: MealPerson) => void;
  onPrevDay: () => void;
  onNextDay: () => void;
  onToday: () => void;
  onOpenScan: () => void;
  onEditLog: (record: MealLogRecord) => void;
}

const MEAL_TYPE_ORDER: Record<MealType, number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
};

const MEAL_TYPE_BADGE: Record<MealType, string> = {
  breakfast: 'bg-amber-500/15 text-amber-800',
  lunch: 'bg-sky-500/15 text-sky-800',
  dinner: 'bg-indigo-500/15 text-indigo-800',
  snack: 'bg-rose-500/15 text-rose-800',
};

function formatDateLabel(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'UTC',
    weekday: 'short',
  }).format(dt);
  return `${m}月${d}日（${weekday}）`;
}

function progressPct(value: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min(100, Math.round((value / goal) * 100));
}

export function MealLogView({
  activeTab,
  onSelectTab,
  logs,
  selectedDate,
  onSelectDate,
  selectedPerson,
  onSelectPerson,
  onPrevDay,
  onNextDay,
  onToday,
  onOpenScan,
  onEditLog,
}: MealLogViewProps) {
  const isToday = selectedDate === getTodayJstYmd();
  const partner: MealPerson = selectedPerson === 'kazuhiro' ? 'yu' : 'kazuhiro';

  const summary = aggregateDailyNutrition(logs, selectedDate, selectedPerson);
  const partnerSummary = aggregateDailyNutrition(logs, selectedDate, partner);
  const goal = DEFAULT_DAILY_GOALS[selectedPerson];

  const dayLogs = logs
    .filter((l) => l.date === selectedDate && l.person === selectedPerson)
    .sort((a, b) => {
      const orderDiff = MEAL_TYPE_ORDER[a.mealType] - MEAL_TYPE_ORDER[b.mealType];
      if (orderDiff !== 0) return orderDiff;
      return a.createdAt - b.createdAt;
    });

  const calPct = progressPct(summary.calories, goal.calories);
  const calRemaining = goal.calories - summary.calories;

  return (
    <div className="space-y-4">
      {/* 個人切替ピル（全タブ共通） */}
      <div className="liquid-glass grid grid-cols-2 gap-1.5 rounded-3xl p-1.5">
        {(['kazuhiro', 'yu'] as const).map((person) => {
          const isSelected = selectedPerson === person;
          const total =
            person === selectedPerson ? summary.calories : partnerSummary.calories;
          const avatar =
            person === 'yu' ? '/avatar-yu.png' : '/avatar-kazuhiro.png';
          return (
            <button
              key={person}
              type="button"
              onClick={() => onSelectPerson(person)}
              className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-left transition active:scale-[0.98] ${
                isSelected
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:bg-white/40'
              }`}
            >
              <img
                src={avatar}
                alt={MEAL_PERSON_LABELS[person]}
                className="h-10 w-10 shrink-0 rounded-full border border-white object-cover shadow-2xs"
              />
              <div className="min-w-0 flex-1">
                <div className="text-base font-extrabold leading-tight">
                  {MEAL_PERSON_LABELS[person]}
                </div>
                <div className="text-sm font-bold text-slate-500">
                  {total.toLocaleString('ja-JP')} kcal
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {activeTab === 'calendar' ? (
        <MealCalendarView
          logs={logs}
          selectedDate={selectedDate}
          selectedPerson={selectedPerson}
          onSelectDate={(ymd) => {
            onSelectDate(ymd);
            onSelectTab('logs');
          }}
        />
      ) : activeTab === 'charts' ? (
        <MealChartsView
          logs={logs}
          selectedDate={selectedDate}
          selectedPerson={selectedPerson}
        />
      ) : activeTab === 'review' ? (
        <MealWeeklyReviewView
          logs={logs}
          selectedDate={selectedDate}
          selectedPerson={selectedPerson}
        />
      ) : (
        <>
          {/* 日付切替バー */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onPrevDay}
              aria-label="前日"
              className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <button
              type="button"
              onClick={onToday}
              className="text-center active:scale-95"
            >
              <div className="text-3xl font-extrabold tracking-tight text-slate-900">
                {formatDateLabel(selectedDate)}
              </div>
              <div className="text-sm font-bold text-slate-500">
                {isToday ? 'きょうの記録' : 'タップで今日に戻る'}
              </div>
            </button>

            <button
              type="button"
              onClick={onNextDay}
              aria-label="翌日"
              className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          {/* 日毎の合計サマリーカード */}
          <section className="liquid-glass rounded-3xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-500">
                  <Flame className="h-4 w-4 text-orange-500" />
                  {MEAL_PERSON_LABELS[selectedPerson]}の摂取カロリー
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-5xl font-black tracking-tight text-slate-900">
                    {summary.calories.toLocaleString('ja-JP')}
                  </span>
                  <span className="text-base font-bold text-slate-500">
                    / {goal.calories.toLocaleString('ja-JP')} kcal
                  </span>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-extrabold ${
                  calRemaining >= 0
                    ? 'bg-emerald-500/15 text-emerald-800'
                    : 'bg-rose-500/15 text-rose-800'
                }`}
              >
                {calRemaining >= 0
                  ? `あと ${calRemaining.toLocaleString('ja-JP')} kcal`
                  : `+${Math.abs(calRemaining).toLocaleString('ja-JP')} kcal`}
              </span>
            </div>

            {/* カロリー進捗バー */}
            <div className="mt-3.5 h-3 w-full overflow-hidden rounded-full bg-slate-900/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  calRemaining >= 0 ? 'bg-sky-500' : 'bg-rose-500'
                }`}
                style={{ width: `${calPct}%` }}
              />
            </div>

            {/* PFC 3カラム */}
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {[
                {
                  label: 'たんぱく質',
                  short: 'P',
                  value: summary.protein,
                  target: goal.protein,
                  barClass: 'bg-sky-500',
                  textClass: 'text-sky-700',
                },
                {
                  label: '脂質',
                  short: 'F',
                  value: summary.fat,
                  target: goal.fat,
                  barClass: 'bg-amber-500',
                  textClass: 'text-amber-700',
                },
                {
                  label: '炭水化物',
                  short: 'C',
                  value: summary.carbs,
                  target: goal.carbs,
                  barClass: 'bg-emerald-500',
                  textClass: 'text-emerald-700',
                },
              ].map((macro) => (
                <div key={macro.short} className="rounded-2xl bg-white/70 p-3.5">
                  <div className={`text-xs font-extrabold ${macro.textClass}`}>
                    {macro.label}
                  </div>
                  <div className="mt-0.5 text-xl font-black text-slate-900">
                    {macro.value}
                    <span className="ml-0.5 text-sm font-bold text-slate-500">g</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900/10">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${macro.barClass}`}
                      style={{ width: `${progressPct(macro.value, macro.target)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-slate-500">
                    目安 {macro.target}g
                  </div>
                </div>
              ))}
            </div>

            {/* 食物繊維・塩分 */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 px-1 text-sm font-bold text-slate-600">
              <span>食物繊維 {summary.fiber}g</span>
              <span>食塩相当量 {summary.salt}g</span>
              <span>{summary.count}食記録済み</span>
            </div>
          </section>

          {/* 大きな撮影ボタン */}
          <button
            type="button"
            onClick={onOpenScan}
            className="flex min-h-[68px] w-full items-center justify-center gap-3 rounded-3xl bg-sky-600 px-6 py-4 text-xl font-extrabold text-white shadow-xl shadow-slate-900/15 transition active:scale-[0.98]"
          >
            <Camera className="h-7 w-7" />
            写真で食事を記録
          </button>

          {/* 食事ログ一覧 */}
          <section className="space-y-3">
            <div className="px-1 text-sm font-extrabold tracking-wide text-slate-500">
              {MEAL_PERSON_LABELS[selectedPerson]}の食事ログ
            </div>

            {dayLogs.length === 0 ? (
              <div className="liquid-glass flex flex-col items-center justify-center gap-2 rounded-3xl px-6 py-10 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900/5 text-slate-400">
                  <Utensils className="h-7 w-7" />
                </div>
                <div className="text-base font-extrabold text-slate-700">
                  まだ記録がありません
                </div>
                <div className="text-sm font-medium text-slate-500">
                  「写真で食事を記録」から撮るだけでAIが計算します
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {dayLogs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onEditLog(item)}
                    className="liquid-glass flex w-full items-start gap-3.5 rounded-3xl p-4 text-left transition hover:bg-white/85 active:scale-[0.99]"
                  >
                    {item.photoUrl ? (
                      <img
                        src={item.photoUrl}
                        alt={item.title}
                        className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-2xs"
                      />
                    ) : (
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-slate-900/5 text-slate-400">
                        <Utensils className="h-7 w-7" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                            MEAL_TYPE_BADGE[item.mealType]
                          }`}
                        >
                          {MEAL_TYPE_LABELS[item.mealType]}
                        </span>
                        <span className="shrink-0 text-lg font-black text-slate-900">
                          {item.calories.toLocaleString('ja-JP')}
                          <span className="ml-0.5 text-xs font-bold text-slate-500">
                            kcal
                          </span>
                        </span>
                      </div>

                      <div className="mt-1 truncate text-lg font-extrabold text-slate-900">
                        {item.title}
                      </div>

                      {item.placeName && (
                        <div className="mt-0.5 flex items-center gap-1 text-xs font-bold text-slate-500">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                          <span className="truncate">{item.placeName}</span>
                        </div>
                      )}

                      <div className="mt-1 flex flex-wrap gap-2.5 text-sm font-bold text-slate-500">
                        <span>P {item.protein}g</span>
                        <span>F {item.fat}g</span>
                        <span>C {item.carbs}g</span>
                      </div>

                      {item.aiComment && (
                        <div className="mt-1.5 flex items-start gap-1.5 text-xs font-bold text-sky-700">
                          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span className="line-clamp-2">{item.aiComment}</span>
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
