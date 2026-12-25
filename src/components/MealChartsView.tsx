import { useMemo, useState } from 'react';
import { getTodayJstYmd, shiftYmd } from '../lib/mealService';
import {
  DEFAULT_DAILY_GOALS,
  type MealLogRecord,
  type MealPerson,
} from '../types/meal';

interface MealChartsViewProps {
  logs: MealLogRecord[];
  selectedDate: string;
  selectedPerson: MealPerson;
}

type RangeMode = 'week' | 'month';

export function MealChartsView({
  logs,
  selectedDate,
  selectedPerson,
}: MealChartsViewProps) {
  const [range, setRange] = useState<RangeMode>('week');
  const goal = DEFAULT_DAILY_GOALS[selectedPerson];
  const daysCount = range === 'week' ? 7 : 30;
  const anchorDate = selectedDate || getTodayJstYmd();

  const series = useMemo(() => {
    const byDate = new Map<
      string,
      { calories: number; protein: number; fat: number; carbs: number; count: number }
    >();
    for (const item of logs) {
      if (item.person !== selectedPerson) continue;
      const cur = byDate.get(item.date) || {
        calories: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
        count: 0,
      };
      cur.calories += Number(item.calories) || 0;
      cur.protein += Number(item.protein) || 0;
      cur.fat += Number(item.fat) || 0;
      cur.carbs += Number(item.carbs) || 0;
      cur.count += 1;
      byDate.set(item.date, cur);
    }

    const result: Array<{
      date: string;
      label: string;
      calories: number;
      protein: number;
      fat: number;
      carbs: number;
      count: number;
    }> = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const ymd = shiftYmd(anchorDate, -i);
      const data = byDate.get(ymd) || {
        calories: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
        count: 0,
      };
      const m = Number(ymd.slice(5, 7));
      const d = Number(ymd.slice(8, 10));
      result.push({
        date: ymd,
        label: range === 'week' ? `${m}/${d}` : `${d}`,
        ...data,
      });
    }
    return result;
  }, [logs, selectedPerson, anchorDate, daysCount, range]);

  const recordedDays = series.filter((d) => d.count > 0);
  const divisor = Math.max(1, recordedDays.length);
  const avgCal = Math.round(
    recordedDays.reduce((s, d) => s + d.calories, 0) / divisor
  );
  const avgP =
    Math.round((recordedDays.reduce((s, d) => s + d.protein, 0) / divisor) * 10) /
    10;
  const avgF =
    Math.round((recordedDays.reduce((s, d) => s + d.fat, 0) / divisor) * 10) / 10;
  const avgC =
    Math.round((recordedDays.reduce((s, d) => s + d.carbs, 0) / divisor) * 10) /
    10;

  // PFCカロリー比率（P:4kcal, F:9kcal, C:4kcal）
  const pKcal = avgP * 4;
  const fKcal = avgF * 9;
  const cKcal = avgC * 4;
  const macroKcalTotal = Math.max(1, pKcal + fKcal + cKcal);
  const pPct = recordedDays.length > 0 ? Math.round((pKcal / macroKcalTotal) * 100) : 0;
  const fPct = recordedDays.length > 0 ? Math.round((fKcal / macroKcalTotal) * 100) : 0;
  const cPct =
    recordedDays.length > 0 ? Math.max(0, 100 - pPct - fPct) : 0;

  // SVG ドーナツ計算
  const r = 54;
  const circ = 2 * Math.PI * r;
  const pLen = (pPct / 100) * circ;
  const fLen = (fPct / 100) * circ;
  const cLen = (cPct / 100) * circ;

  // 棒グラフ最大値
  const maxVal = Math.max(
    goal.calories * 1.15,
    ...series.map((d) => d.calories),
    500
  );
  const goalLineBottomPct = Math.min(95, Math.max(5, (goal.calories / maxVal) * 100));

  return (
    <div className="space-y-4">
      {/* 期間切替 */}
      <div className="liquid-glass grid grid-cols-2 gap-1.5 rounded-3xl p-1.5">
        {([
          { id: 'week', label: '週間（7日間）' },
          { id: 'month', label: '月間（30日間）' },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setRange(item.id)}
            className={`rounded-2xl py-3 text-base font-extrabold transition active:scale-[0.98] ${
              range === item.id
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-white/50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* PFC バランスリング */}
      <section className="liquid-glass rounded-3xl p-5 sm:p-6">
        <div className="text-base font-extrabold text-slate-800">
          PFC バランスリング（平均）
        </div>
        <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:justify-around">
          <div className="relative h-40 w-40 shrink-0">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="16"
              />
              {recordedDays.length > 0 && (
                <>
                  <circle
                    cx="70"
                    cy="70"
                    r={r}
                    fill="none"
                    stroke="#0ea5e9"
                    strokeWidth="16"
                    strokeDasharray={`${pLen} ${circ}`}
                    strokeDashoffset={0}
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={r}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="16"
                    strokeDasharray={`${fLen} ${circ}`}
                    strokeDashoffset={-pLen}
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={r}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="16"
                    strokeDasharray={`${cLen} ${circ}`}
                    strokeDashoffset={-(pLen + fLen)}
                  />
                </>
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="text-2xl font-black text-slate-900">
                {avgCal.toLocaleString('ja-JP')}
              </div>
              <div className="text-xs font-bold text-slate-500">kcal / 日</div>
            </div>
          </div>

          <div className="grid w-full max-w-xs gap-2.5">
            {[
              {
                label: 'たんぱく質 (P)',
                pct: pPct,
                grams: avgP,
                dot: 'bg-sky-500',
                ideal: '理想 13〜20%',
              },
              {
                label: '脂質 (F)',
                pct: fPct,
                grams: avgF,
                dot: 'bg-amber-500',
                ideal: '理想 20〜30%',
              },
              {
                label: '炭水化物 (C)',
                pct: cPct,
                grams: avgC,
                dot: 'bg-emerald-500',
                ideal: '理想 50〜65%',
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between rounded-2xl bg-white/75 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`h-3 w-3 rounded-full ${row.dot}`} />
                  <div>
                    <div className="text-sm font-extrabold text-slate-800">
                      {row.label}
                    </div>
                    <div className="text-xs font-bold text-slate-400">
                      {row.ideal}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-black text-slate-900">
                    {row.pct}%
                  </div>
                  <div className="text-xs font-bold text-slate-500">
                    {row.grams}g
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* カロリー推移グラフ */}
      <section className="liquid-glass rounded-3xl p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-base font-extrabold text-slate-800">
            カロリー推移
          </div>
          <div className="text-xs font-bold text-slate-500">
            記録 {recordedDays.length}日 / {daysCount}日・目標 {goal.calories}kcal
          </div>
        </div>

        <div className="relative mt-5 h-48 w-full">
          {/* 目標破線 */}
          <div
            className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-sky-400/70"
            style={{ bottom: `${goalLineBottomPct}%` }}
          >
            <span className="absolute -top-5 right-0 rounded bg-white/85 px-1.5 text-[10px] font-extrabold text-sky-700">
              目標 {goal.calories}
            </span>
          </div>

          {/* 棒グラフ */}
          <div className="flex h-full items-end gap-1 pt-4">
            {series.map((d) => {
              const heightPct =
                d.calories > 0 ? Math.max(4, Math.min(100, (d.calories / maxVal) * 100)) : 0;
              const over = d.calories > goal.calories;
              return (
                <div
                  key={d.date}
                  title={`${d.date}: ${Math.round(d.calories)}kcal`}
                  className="flex h-full flex-1 flex-col items-center justify-end"
                >
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      d.calories === 0
                        ? 'bg-slate-200/60'
                        : over
                          ? 'bg-rose-500'
                          : 'bg-sky-500'
                    }`}
                    style={{
                      height: d.calories === 0 ? '4px' : `${heightPct}%`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* X軸ラベル */}
        <div className="mt-2 flex items-center justify-between text-xs font-bold text-slate-500">
          {range === 'week' ? (
            series.map((d) => (
              <span key={d.date} className="flex-1 text-center">
                {d.label}
              </span>
            ))
          ) : (
            <>
              <span>{series[0]?.label}日</span>
              <span>{series[Math.floor(series.length / 2)]?.label}日</span>
              <span>{series[series.length - 1]?.label}日</span>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
