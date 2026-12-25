import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react';
import { fetchWeeklyMealReview } from '../lib/mealApi';
import { aggregateDailyNutrition, shiftYmd } from '../lib/mealService';
import {
  DEFAULT_DAILY_GOALS,
  MEAL_PERSON_LABELS,
  type MealLogRecord,
  type MealPerson,
  type WeeklyReviewResult,
} from '../types/meal';

interface MealWeeklyReviewViewProps {
  logs: MealLogRecord[];
  selectedDate: string;
  selectedPerson: MealPerson;
}

function getWeekStartMonday(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=Sun..6=Sat
  const diff = dow === 0 ? -6 : 1 - dow;
  return shiftYmd(ymd, diff);
}

function formatMd(ymd: string): string {
  return `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;
}

export function MealWeeklyReviewView({
  logs,
  selectedDate,
  selectedPerson,
}: MealWeeklyReviewViewProps) {
  const [weekStart, setWeekStart] = useState(() =>
    getWeekStartMonday(selectedDate)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Record<string, WeeklyReviewResult>>({});

  const weekEnd = shiftYmd(weekStart, 6);
  const weekLabel = `${formatMd(weekStart)} 〜 ${formatMd(weekEnd)}`;
  const cacheKey = `${selectedPerson}_${weekStart}`;
  const review = reviews[cacheKey] || null;
  const goal = DEFAULT_DAILY_GOALS[selectedPerson];

  const weekData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = shiftYmd(weekStart, i);
      const totals = aggregateDailyNutrition(logs, date, selectedPerson);
      return { date, ...totals };
    });

    const recorded = days.filter((d) => d.count > 0);
    const divisor = Math.max(1, recorded.length);
    const avgCal = Math.round(
      recorded.reduce((s, d) => s + d.calories, 0) / divisor
    );
    const avgP =
      Math.round((recorded.reduce((s, d) => s + d.protein, 0) / divisor) * 10) /
      10;
    const avgF =
      Math.round((recorded.reduce((s, d) => s + d.fat, 0) / divisor) * 10) / 10;
    const avgC =
      Math.round((recorded.reduce((s, d) => s + d.carbs, 0) / divisor) * 10) /
      10;

    const topMenus = logs
      .filter(
        (l) =>
          l.person === selectedPerson &&
          l.date >= weekStart &&
          l.date <= weekEnd
      )
      .map((l) => l.title)
      .slice(0, 12);

    return { days, recordedCount: recorded.length, avgCal, avgP, avgF, avgC, topMenus };
  }, [logs, weekStart, weekEnd, selectedPerson]);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWeeklyMealReview({
        personName: MEAL_PERSON_LABELS[selectedPerson],
        weekLabel,
        goalCalories: goal.calories,
        days: weekData.days,
        topMenus: weekData.topMenus,
      });
      setReviews((prev) => ({ ...prev, [cacheKey]: res }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '週次AIレビューの生成に失敗しました。'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 週切替バー */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setWeekStart((prev) => shiftYmd(prev, -7))}
          aria-label="前の週"
          className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <div className="text-center">
          <div className="text-2xl font-extrabold tracking-tight text-slate-900">
            {weekLabel}
          </div>
          <div className="text-sm font-bold text-slate-500">
            {MEAL_PERSON_LABELS[selectedPerson]}の週次AIレビュー
          </div>
        </div>
        <button
          type="button"
          onClick={() => setWeekStart((prev) => shiftYmd(prev, 7))}
          aria-label="次の週"
          className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      {/* 週サマリー */}
      <section className="liquid-glass rounded-3xl p-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/75 p-3">
            <div className="text-xs font-extrabold text-slate-500">記録日数</div>
            <div className="mt-0.5 text-2xl font-black text-slate-900">
              {weekData.recordedCount}
              <span className="ml-0.5 text-sm font-bold text-slate-500">/ 7日</span>
            </div>
          </div>
          <div className="rounded-2xl bg-white/75 p-3">
            <div className="text-xs font-extrabold text-slate-500">平均カロリー</div>
            <div className="mt-0.5 text-2xl font-black text-slate-900">
              {weekData.avgCal.toLocaleString('ja-JP')}
            </div>
          </div>
          <div className="rounded-2xl bg-white/75 p-3">
            <div className="text-xs font-extrabold text-sky-700">平均 P / F</div>
            <div className="mt-0.5 text-lg font-black text-slate-900">
              {weekData.avgP}g / {weekData.avgF}g
            </div>
          </div>
          <div className="rounded-2xl bg-white/75 p-3">
            <div className="text-xs font-extrabold text-emerald-700">平均 C</div>
            <div className="mt-0.5 text-lg font-black text-slate-900">
              {weekData.avgC}g
            </div>
          </div>
        </div>
      </section>

      {/* 生成ボタン */}
      <button
        type="button"
        onClick={() => void handleGenerate()}
        disabled={loading || weekData.recordedCount === 0}
        className="flex min-h-[64px] w-full items-center justify-center gap-2.5 rounded-3xl bg-sky-600 px-6 py-4 text-lg font-extrabold text-white shadow-xl shadow-slate-900/15 transition active:scale-[0.98] disabled:opacity-50"
      >
        {loading ? (
          <Loader2 className="h-6 w-6 animate-spin" />
        ) : (
          <Sparkles className="h-6 w-6" />
        )}
        {loading
          ? 'Gemini AIで分析中…'
          : review
            ? 'レビューを再生成する'
            : 'Gemini AIで今週をレビュー'}
      </button>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </div>
      )}

      {weekData.recordedCount === 0 && !review && (
        <div className="liquid-glass rounded-3xl px-6 py-8 text-center text-base font-bold text-slate-500">
          この週にはまだ食事の記録がありません。記録が1日以上あるとAIレビューを作成できます。
        </div>
      )}

      {/* AIレビュー結果 */}
      {review && (
        <section className="liquid-glass space-y-4 rounded-3xl p-5 sm:p-6">
          <div className="flex items-start gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-sky-700">
                Gemini 週次レポート
              </div>
              <h3 className="text-xl font-black text-slate-900">
                {review.headline}
              </h3>
            </div>
          </div>

          {review.summary && (
            <p className="text-base font-medium leading-relaxed text-slate-700">
              {review.summary}
            </p>
          )}

          {review.goodPoints.length > 0 && (
            <div className="rounded-2xl bg-emerald-500/10 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                良かったところ
              </div>
              <ul className="space-y-1.5 text-base font-bold text-emerald-950">
                {review.goodPoints.map((pt, i) => (
                  <li key={i}>・{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {review.improvements.length > 0 && (
            <div className="rounded-2xl bg-amber-500/10 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-amber-800">
                <Lightbulb className="h-4 w-4" />
                ゆるい改善ヒント
              </div>
              <ul className="space-y-1.5 text-base font-bold text-amber-950">
                {review.improvements.map((pt, i) => (
                  <li key={i}>・{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {review.nextWeekTip && (
            <div className="rounded-2xl bg-sky-500/10 p-4">
              <div className="mb-1 flex items-center gap-1.5 text-sm font-extrabold text-sky-800">
                <Target className="h-4 w-4" />
                来週の1アクション
              </div>
              <p className="text-base font-extrabold text-sky-950">
                {review.nextWeekTip}
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
