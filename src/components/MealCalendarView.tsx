import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Utensils } from 'lucide-react';
import { getTodayJstYmd } from '../lib/mealService';
import {
  DEFAULT_DAILY_GOALS,
  type MealLogRecord,
  type MealPerson,
} from '../types/meal';

interface MealCalendarViewProps {
  logs: MealLogRecord[];
  selectedDate: string;
  selectedPerson: MealPerson;
  onSelectDate: (ymd: string) => void;
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function buildMonthGrid(year: number, month: number): Array<string | null> {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push(`${year}-${mm}-${dd}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function MealCalendarView({
  logs,
  selectedDate,
  selectedPerson,
  onSelectDate,
}: MealCalendarViewProps) {
  const initialY = Number(selectedDate.slice(0, 4)) || new Date().getFullYear();
  const initialM = Number(selectedDate.slice(5, 7)) || new Date().getMonth() + 1;
  const [viewYear, setViewYear] = useState(initialY);
  const [viewMonth, setViewMonth] = useState(initialM);

  const todayYmd = getTodayJstYmd();
  const goal = DEFAULT_DAILY_GOALS[selectedPerson];

  const byDate = useMemo(() => {
    const map = new Map<
      string,
      { calories: number; count: number; photoUrl?: string }
    >();
    for (const item of logs) {
      if (item.person !== selectedPerson) continue;
      const cur = map.get(item.date) || { calories: 0, count: 0 };
      cur.calories += Number(item.calories) || 0;
      cur.count += 1;
      if (!cur.photoUrl && item.photoUrl) {
        cur.photoUrl = item.photoUrl;
      }
      map.set(item.date, cur);
    }
    return map;
  }, [logs, selectedPerson]);

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthPrefix = `${viewYear}-${String(viewMonth).padStart(2, '0')}-`;
  const monthDays = Array.from(byDate.entries()).filter(([d]) =>
    d.startsWith(monthPrefix)
  );
  const recordedDaysCount = monthDays.length;
  const avgMonthKcal =
    recordedDaysCount > 0
      ? Math.round(
          monthDays.reduce((s, [, v]) => s + v.calories, 0) / recordedDaysCount
        )
      : 0;

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth - 1 + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth() + 1);
  };

  return (
    <div className="space-y-4">
      {/* 月切替 */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="前月"
          className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <div className="text-center">
          <div className="text-2xl font-extrabold tracking-tight text-slate-900">
            {viewYear}年 {viewMonth}月
          </div>
          <div className="text-sm font-bold text-slate-500">
            記録 {recordedDaysCount}日 ・ 平均 {avgMonthKcal.toLocaleString('ja-JP')} kcal
          </div>
        </div>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="翌月"
          className="liquid-glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-slate-800 active:scale-95"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      {/* カレンダー本体 */}
      <section className="liquid-glass rounded-3xl p-3 sm:p-4">
        <div className="mb-2 grid grid-cols-7 text-center text-xs font-extrabold">
          {WEEKDAYS.map((w, idx) => (
            <div
              key={w}
              className={
                idx === 0
                  ? 'text-rose-500'
                  : idx === 6
                    ? 'text-sky-600'
                    : 'text-slate-500'
              }
            >
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((ymd, idx) => {
            if (!ymd) {
              return <div key={`empty-${idx}`} className="min-h-[68px]" />;
            }
            const dayNum = Number(ymd.slice(8, 10));
            const data = byDate.get(ymd);
            const isToday = ymd === todayYmd;
            const isSelected = ymd === selectedDate;
            const overGoal = data ? data.calories > goal.calories : false;

            return (
              <button
                key={ymd}
                type="button"
                onClick={() => onSelectDate(ymd)}
                className={`relative flex min-h-[72px] flex-col items-center justify-start gap-1 overflow-hidden rounded-2xl p-1 text-center transition active:scale-95 ${
                  isSelected
                    ? 'bg-sky-600 text-white shadow-sm'
                    : isToday
                      ? 'bg-sky-500/15 text-sky-900 ring-1 ring-sky-400/60'
                      : 'bg-white/65 text-slate-800 hover:bg-white'
                }`}
              >
                <span className="text-xs font-extrabold leading-none">
                  {dayNum}
                </span>

                {data?.photoUrl ? (
                  <img
                    src={data.photoUrl}
                    alt=""
                    className={`h-8 w-8 rounded-full object-cover ring-2 ${
                      overGoal ? 'ring-rose-400' : 'ring-emerald-400'
                    }`}
                  />
                ) : data ? (
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      overGoal
                        ? 'bg-rose-500/20 text-rose-700'
                        : 'bg-emerald-500/20 text-emerald-700'
                    }`}
                  >
                    <Utensils className="h-3.5 w-3.5" />
                  </div>
                ) : (
                  <div className="h-8 w-8" />
                )}

                {data && (
                  <span
                    className={`text-[10px] font-black leading-none ${
                      isSelected
                        ? 'text-white'
                        : overGoal
                          ? 'text-rose-600'
                          : 'text-emerald-700'
                    }`}
                  >
                    {Math.round(data.calories)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 凡例 */}
        <div className="mt-3 flex items-center justify-center gap-4 text-xs font-bold text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            目標内
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            目標超過
          </span>
          <span>タップで日別記録へ</span>
        </div>
      </section>
    </div>
  );
}
