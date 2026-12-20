import { useEffect, useMemo, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ImagePlus,
  MapPin,
  Navigation,
  Pencil,
  Trash2,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import type { PhotoItem } from '../types/album';
import type { CalendarEvent, ICloudCalendar } from '../types/calendar';

export type CalendarViewMode = 'month' | 'week';

interface CalendarViewProps {
  year: number;
  month: number; // 1-12
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  viewMode: CalendarViewMode;
  onChangeViewMode: (mode: CalendarViewMode) => void;
  onPrev: () => void;
  onNext: () => void;
  calendars: ICloudCalendar[];
  visibleCalendarUrls: string[];
  onToggleCalendar: (url: string) => void;
  events: CalendarEvent[];
  loading: boolean;
  error: string | null;
  photos: PhotoItem[];
  onOpenAddEventPhoto: (event: CalendarEvent) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (eventUrl: string) => Promise<void>;
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 44; // 1時間 = 44px

function formatYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return formatYmd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

function getWeekDates(
  baseYmd: string
): Array<{ ymd: string; day: number; month: number; weekdayIdx: number }> {
  const [y, m, d] = baseYmd.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  const sunday = new Date(base);
  sunday.setDate(base.getDate() - base.getDay());

  const result: Array<{ ymd: string; day: number; month: number; weekdayIdx: number }> = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(sunday);
    dt.setDate(sunday.getDate() + i);
    result.push({
      ymd: formatYmd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()),
      day: dt.getDate(),
      month: dt.getMonth() + 1,
      weekdayIdx: i,
    });
  }
  return result;
}

function timeToMinutes(timeStr?: string): number {
  if (!timeStr) return 9 * 60;
  const [hh, mm] = timeStr.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return 9 * 60;
  return hh * 60 + mm;
}

interface PositionedCalendarEvent {
  event: CalendarEvent;
  topPx: number;
  heightPx: number;
  col: number;
  colSpan: number;
  totalCols: number;
}

function layoutDayEvents(events: CalendarEvent[]): PositionedCalendarEvent[] {
  if (events.length === 0) return [];

  const items = events
    .map((event) => {
      const startMin = timeToMinutes(event.startTime);
      const rawEndMin = event.endTime ? timeToMinutes(event.endTime) : startMin + 60;
      const durationMin = Math.max(30, rawEndMin - startMin);
      const topPx = (startMin / 60) * HOUR_HEIGHT;
      const heightPx = Math.max(24, (durationMin / 60) * HOUR_HEIGHT - 2);
      const visualEndMin = startMin + Math.max(35, rawEndMin - startMin);
      return { event, startMin, visualEndMin, topPx, heightPx };
    })
    .sort((a, b) => a.startMin - b.startMin || b.visualEndMin - a.visualEndMin);

  const result: PositionedCalendarEvent[] = [];
  let cluster: typeof items = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const colEnds: number[] = [];
    const placed: Array<{ item: (typeof items)[number]; col: number }> = [];

    for (const item of cluster) {
      let assignedCol = colEnds.findIndex((end) => end <= item.startMin);
      if (assignedCol === -1) {
        assignedCol = colEnds.length;
        colEnds.push(item.visualEndMin);
      } else {
        colEnds[assignedCol] = item.visualEndMin;
      }
      placed.push({ item, col: assignedCol });
    }

    const totalCols = colEnds.length;
    for (const p of placed) {
      let colSpan = 1;
      for (let nextCol = p.col + 1; nextCol < totalCols; nextCol++) {
        const hasConflict = placed.some(
          (other) =>
            other.col === nextCol &&
            other.item.startMin < p.item.visualEndMin &&
            other.item.visualEndMin > p.item.startMin
        );
        if (hasConflict) break;
        colSpan++;
      }
      result.push({
        event: p.item.event,
        topPx: p.item.topPx,
        heightPx: p.item.heightPx,
        col: p.col,
        colSpan,
        totalCols,
      });
    }

    cluster = [];
    clusterEnd = -1;
  };

  for (const item of items) {
    if (cluster.length === 0 || item.startMin < clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.visualEndMin);
    } else {
      flushCluster();
      cluster.push(item);
      clusterEnd = item.visualEndMin;
    }
  }
  flushCluster();

  return result;
}

function getSafeCalColor(color?: string): string {
  return color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#0ea5e9';
}

export function CalendarView({
  year,
  month,
  selectedDate,
  onSelectDate,
  viewMode,
  onChangeViewMode,
  onPrev,
  onNext,
  calendars,
  visibleCalendarUrls,
  onToggleCalendar,
  events,
  loading,
  error,
  photos,
  onOpenAddEventPhoto,
  onEditEvent,
  onDeleteEvent,
}: CalendarViewProps) {
  const [detailEvent, setDetailEvent] = useState<CalendarEvent | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<PhotoItem | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [dayDragOffsetX, setDayDragOffsetX] = useState(0);
  const weekScrollRef = useRef<HTMLDivElement | null>(null);
  const selectedEventsSectionRef = useRef<HTMLElement | null>(null);
  const daySwipeRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    axis: 'none' | 'x' | 'y';
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    axis: 'none',
  });
  const swipeRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    axis: 'none' | 'x' | 'y';
    inWeekScroll: boolean;
    startScrollLeft: number;
    maxScrollLeft: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    axis: 'none',
    inWeekScroll: false,
    startScrollLeft: 0,
    maxScrollLeft: 0,
  });

  useEffect(() => {
    if (viewMode === 'week' && weekScrollRef.current) {
      weekScrollRef.current.scrollTop = 7 * HOUR_HEIGHT;
    }
  }, [viewMode]);

  const resetDaySwipe = () => {
    daySwipeRef.current.active = false;
    daySwipeRef.current.axis = 'none';
    setDayDragOffsetX(0);
  };

  const handleDayTouchStart = (e: ReactTouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) {
      resetDaySwipe();
      return;
    }
    const touch = e.touches[0];
    daySwipeRef.current = {
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
      axis: 'none',
    };
  };

  const handleDayTouchMove = (e: ReactTouchEvent<HTMLElement>) => {
    const s = daySwipeRef.current;
    if (!s.active || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - s.startX;
    const dy = touch.clientY - s.startY;

    if (s.axis === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
    }

    if (s.axis !== 'x') return;
    setDayDragOffsetX(Math.max(-96, Math.min(96, dx * 0.65)));
  };

  const handleDayTouchEnd = (e: ReactTouchEvent<HTMLElement>) => {
    const s = daySwipeRef.current;
    if (!s.active) return;
    if (s.axis === 'x' && e.changedTouches.length > 0) {
      const dx = e.changedTouches[0].clientX - s.startX;
      const elapsed = Math.max(1, Date.now() - s.startTime);
      const velocity = Math.abs(dx) / elapsed;
      if (Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && velocity > 0.35)) {
        onSelectDate(shiftYmd(selectedDate, dx < 0 ? 1 : -1));
      }
    }
    resetDaySwipe();
  };

  const resetSwipe = () => {
    swipeRef.current.active = false;
    swipeRef.current.axis = 'none';
    setDragOffsetX(0);
  };

  const handleTouchStart = (e: ReactTouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) {
      resetSwipe();
      return;
    }
    const touch = e.touches[0];
    const weekEl = weekScrollRef.current;
    const inWeekScroll = Boolean(
      viewMode === 'week' && weekEl && weekEl.contains(e.target as Node)
    );
    swipeRef.current = {
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
      axis: 'none',
      inWeekScroll,
      startScrollLeft: weekEl ? weekEl.scrollLeft : 0,
      maxScrollLeft: weekEl ? weekEl.scrollWidth - weekEl.clientWidth : 0,
    };
  };

  const handleTouchMove = (e: ReactTouchEvent<HTMLElement>) => {
    const state = swipeRef.current;
    if (!state.active || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - state.startX;
    const dy = touch.clientY - state.startY;

    if (state.axis === 'none') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;

      if (Math.abs(dy) >= Math.abs(dx)) {
        state.axis = 'y';
        return;
      }

      if (state.inWeekScroll && state.maxScrollLeft > 2) {
        const canSwipePrev = dx > 0 && state.startScrollLeft <= 2;
        const canSwipeNext = dx < 0 && state.startScrollLeft >= state.maxScrollLeft - 2;
        if (!canSwipePrev && !canSwipeNext) {
          state.axis = 'y';
          return;
        }
      }

      state.axis = 'x';
    }

    if (state.axis === 'x') {
      const clamped = Math.max(-48, Math.min(48, dx * 0.35));
      setDragOffsetX(clamped);
    }
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLElement>) => {
    const state = swipeRef.current;
    if (!state.active) return;

    if (state.axis === 'x' && e.changedTouches.length > 0) {
      const dx = e.changedTouches[0].clientX - state.startX;
      const elapsed = Math.max(1, Date.now() - state.startTime);
      const velocity = Math.abs(dx) / elapsed;

      if (Math.abs(dx) >= 48 || (Math.abs(dx) >= 28 && velocity >= 0.35)) {
        if (dx < 0) {
          onNext();
        } else {
          onPrev();
        }
      }
    }

    resetSwipe();
  };

  const todayStr = useMemo(() => {
    const now = new Date();
    return formatYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1).getDay(); // 0: Sun
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells: Array<{ day: number | null; ymd: string | null }> = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null, ymd: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, ymd: formatYmd(year, month, d) });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, ymd: null });
    }
    return cells;
  }, [year, month]);

  const weekDays = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date);
      if (list) {
        list.push(ev);
      } else {
        map.set(ev.date, [ev]);
      }
    }
    return map;
  }, [events]);

  const selectedEvents = useMemo(
    () => eventsByDate.get(selectedDate) || [],
    [eventsByDate, selectedDate]
  );

  const handleDelete = async () => {
    if (!detailEvent || deleting) return;
    setDeleting(true);
    try {
      await onDeleteEvent(detailEvent.href);
      setDetailEvent(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* カレンダー表示切り替えピル（複数選択・色分け） */}
      {calendars.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {calendars.map((cal) => {
            const active = visibleCalendarUrls.includes(cal.url);
            const safeColor = getSafeCalColor(cal.color);
            return (
              <button
                key={cal.id}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleCalendar(cal.url)}
                style={
                  active
                    ? {
                        backgroundColor: `${safeColor}20`,
                        borderColor: safeColor,
                      }
                    : undefined
                }
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-extrabold transition active:scale-95 ${
                  active
                    ? 'text-slate-900 shadow-xs'
                    : 'border-slate-200/80 bg-white/45 text-slate-400 opacity-75'
                }`}
              >
                <span
                  className="flex h-4 w-4 items-center justify-center rounded-full text-white transition"
                  style={{
                    backgroundColor: active ? safeColor : '#cbd5e1',
                  }}
                >
                  {active && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
                </span>
                {cal.name}
              </button>
            );
          })}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700"
        >
          {error}
        </div>
      )}

      {/* カレンダーカード（月間 / 週間） */}
      <section
        className="liquid-glass overflow-hidden rounded-3xl p-3 sm:p-4"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={resetSwipe}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-black text-slate-900">
              {year}年{month}月
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrev}
                aria-label={viewMode === 'week' ? '前の週へ' : '前の月へ'}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-white/90 text-slate-700 shadow-2xs transition hover:bg-white active:scale-95"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2.4} />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  onSelectDate(
                    formatYmd(now.getFullYear(), now.getMonth() + 1, now.getDate())
                  );
                }}
                className="flex h-8 items-center justify-center rounded-xl border border-slate-200/90 bg-white/90 px-2.5 text-xs font-extrabold text-slate-700 shadow-2xs transition hover:bg-white active:scale-95"
              >
                {viewMode === 'week' ? '今週' : '今月'}
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label={viewMode === 'week' ? '次の週へ' : '次の月へ'}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-white/90 text-slate-700 shadow-2xs transition hover:bg-white active:scale-95"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2.4} />
              </button>
            </div>
            {loading && (
              <span className="text-xs font-bold text-slate-500">同期中...</span>
            )}
          </div>

          {/* 月間 / 週間 切り替え */}
          <div className="flex rounded-full bg-slate-900/10 p-1">
            <button
              type="button"
              onClick={() => onChangeViewMode('month')}
              className={`rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                viewMode === 'month'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              月間
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('week')}
              className={`rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                viewMode === 'week'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              週間
            </button>
          </div>
        </div>

        <div
          className={viewMode === 'month' ? 'touch-pan-y' : undefined}
          style={{
            transform: dragOffsetX !== 0 ? `translateX(${dragOffsetX}px)` : undefined,
            transition: dragOffsetX === 0 ? 'transform 180ms ease-out' : 'none',
          }}
        >
        {viewMode === 'month' ? (
          <>
            <div
              className="grid gap-1 text-center text-xs font-extrabold"
              style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}
            >
              {WEEKDAYS.map((w, idx) => (
                <div
                  key={w}
                  className={`py-1 ${
                    idx === 0
                      ? 'text-rose-500'
                      : idx === 6
                        ? 'text-sky-600'
                        : 'text-slate-500'
                  }`}
                >
                  {w}
                </div>
              ))}
            </div>

            <div
              className="mt-1 grid gap-1"
              style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}
            >
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.ymd) {
                  return <div key={`empty-${idx}`} className="min-h-[76px] min-w-0" />;
                }
                const isSelected = cell.ymd === selectedDate;
                const isToday = cell.ymd === todayStr;
                const dayEvents = eventsByDate.get(cell.ymd) || [];
                const dayOfWeek = idx % 7;

                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    onClick={() => {
                      onSelectDate(cell.ymd!);
                      if (dayEvents.length > 1) {
                        requestAnimationFrame(() => {
                          selectedEventsSectionRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start',
                          });
                        });
                      }
                    }}
                    className={`box-border flex min-h-[76px] w-full min-w-0 flex-col items-stretch justify-start overflow-hidden rounded-xl px-0.5 py-1 text-left transition ${
                      isSelected
                        ? 'bg-slate-900 text-white shadow'
                        : isToday
                          ? 'bg-sky-500/15 text-sky-900 ring-1 ring-sky-500/40'
                          : dayOfWeek === 0
                            ? 'bg-white/40 text-rose-600 hover:bg-white/70'
                            : dayOfWeek === 6
                              ? 'bg-white/40 text-sky-700 hover:bg-white/70'
                              : 'bg-white/40 text-slate-800 hover:bg-white/70'
                    }`}
                  >
                    <span className="mb-0.5 text-center text-xs font-extrabold leading-none">
                      {cell.day}
                    </span>
                    <div className="flex w-full min-w-0 flex-col gap-0.5">
                      {dayEvents.map((ev) => {
                        const evColor = getSafeCalColor(ev.calendarColor);
                        return (
                          <div
                            key={`${ev.calendarUrl || ''}-${ev.uid}-${ev.date}`}
                            onClick={(e) => {
                              if (dayEvents.length === 1) {
                                e.stopPropagation();
                                onSelectDate(cell.ymd!);
                                setDetailEvent(ev);
                              }
                            }}
                            style={
                              !isSelected
                                ? {
                                    backgroundColor: `${evColor}22`,
                                    borderLeft: `2px solid ${evColor}`,
                                  }
                                : {
                                    borderLeft: `2px solid ${evColor}`,
                                  }
                            }
                            className={`w-full truncate rounded px-1 py-0.5 text-[10px] font-bold leading-tight ${
                              isSelected ? 'bg-white/20 text-white' : 'text-slate-900'
                            }`}
                          >
                            {ev.title}
                          </div>
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div
            ref={weekScrollRef}
            className="max-h-[480px] overflow-auto rounded-2xl border border-slate-900/10 bg-white/50"
          >
            <div className="min-w-[660px]">
              {/* 曜日ヘッダー＋終日予定（縦スクロール時に上部固定） */}
              <div
                className="sticky top-0 z-20 grid border-b border-slate-900/10 bg-white/95 backdrop-blur"
                style={{ gridTemplateColumns: '48px repeat(7, minmax(84px, 1fr))' }}
              >
                <div className="sticky left-0 z-30 flex items-center justify-center border-r border-slate-900/10 bg-white/95 text-[10px] font-extrabold text-slate-400">
                  終日
                </div>
                {weekDays.map((wd) => {
                  const isToday = wd.ymd === todayStr;
                  const isSelected = wd.ymd === selectedDate;
                  const allDayEvents = (eventsByDate.get(wd.ymd) || []).filter(
                    (ev) => ev.allDay
                  );
                  return (
                    <div
                      key={`head-${wd.ymd}`}
                      onClick={() => onSelectDate(wd.ymd)}
                      className={`cursor-pointer border-r border-slate-900/10 p-1.5 last:border-r-0 ${
                        isSelected
                          ? 'bg-slate-900/5'
                          : isToday
                            ? 'bg-sky-500/10'
                            : ''
                      }`}
                    >
                      <div
                        className={`text-center text-xs font-black ${
                          wd.weekdayIdx === 0
                            ? 'text-rose-600'
                            : wd.weekdayIdx === 6
                              ? 'text-sky-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {wd.month}/{wd.day}（{WEEKDAYS[wd.weekdayIdx]}）
                      </div>
                      {allDayEvents.length > 0 && (
                        <div className="mt-1 space-y-0.5">
                          {allDayEvents.map((ev) => {
                            const evColor = getSafeCalColor(ev.calendarColor);
                            return (
                              <button
                                key={`${ev.calendarUrl || ''}-${ev.uid}-allday`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectDate(wd.ymd);
                                  setDetailEvent(ev);
                                }}
                                style={{
                                  backgroundColor: `${evColor}22`,
                                  borderLeft: `2px solid ${evColor}`,
                                }}
                                className="block w-full truncate rounded px-1 py-0.5 text-left text-[10px] font-bold text-slate-900"
                              >
                                {ev.title}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 24時間タイムライン本体 */}
              <div
                className="relative grid"
                style={{ gridTemplateColumns: '48px repeat(7, minmax(84px, 1fr))' }}
              >
                {/* 左端の時刻列（横スクロール時に左固定） */}
                <div className="sticky left-0 z-10 border-r border-slate-900/10 bg-white/90 backdrop-blur">
                  {HOURS.map((h) => (
                    <div
                      key={`hour-${h}`}
                      style={{ height: `${HOUR_HEIGHT}px` }}
                      className="border-b border-slate-900/5 pr-1.5 pt-0.5 text-right text-[10px] font-bold text-slate-400"
                    >
                      {String(h).padStart(2, '0')}:00
                    </div>
                  ))}
                </div>

                {/* 日〜土の7列 */}
                {weekDays.map((wd) => {
                  const timedEvents = (eventsByDate.get(wd.ymd) || []).filter(
                    (ev) => !ev.allDay
                  );
                  const positionedEvents = layoutDayEvents(timedEvents);
                  const isSelected = wd.ymd === selectedDate;
                  return (
                    <div
                      key={`col-${wd.ymd}`}
                      onClick={() => onSelectDate(wd.ymd)}
                      className={`relative border-r border-slate-900/10 last:border-r-0 ${
                        isSelected ? 'bg-slate-900/[0.03]' : ''
                      }`}
                      style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}
                    >
                      {HOURS.map((h) => (
                        <div
                          key={`grid-${wd.ymd}-${h}`}
                          style={{ height: `${HOUR_HEIGHT}px` }}
                          className="border-b border-slate-900/5"
                        />
                      ))}

                      {positionedEvents.map(({ event: ev, topPx, heightPx, col, colSpan, totalCols }) => {
                        const leftPct = (col / totalCols) * 100;
                        const widthPct = (colSpan / totalCols) * 100;
                        const isCompact = heightPx < 34;
                        const evColor = getSafeCalColor(ev.calendarColor);
                        const evSoftBg = `${evColor}22`;

                        return (
                          <button
                            key={`${ev.calendarUrl || ''}-${ev.uid}-${ev.date}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectDate(wd.ymd);
                              setDetailEvent(ev);
                            }}
                            style={{
                              top: `${topPx}px`,
                              height: `${heightPx}px`,
                              left: `calc(${leftPct}% + 2px)`,
                              width: `calc(${widthPct}% - 4px)`,
                              background: `linear-gradient(0deg, ${evSoftBg}, ${evSoftBg}), rgba(255, 255, 255, 0.94)`,
                              borderLeft: `3px solid ${evColor}`,
                            }}
                            className={`absolute overflow-hidden rounded-lg py-0.5 text-left shadow-xs ring-1 ring-white/80 transition active:scale-[0.98] ${
                              totalCols > 1 ? 'px-1' : 'px-1.5'
                            }`}
                          >
                            {isCompact ? (
                              <div className="truncate text-[10px] font-extrabold leading-tight text-slate-900">
                                {ev.startTime ? (
                                  <span className="mr-1 text-slate-600">{ev.startTime}</span>
                                ) : null}
                                {ev.title}
                              </div>
                            ) : (
                              <>
                                <div className="truncate text-[10px] font-extrabold leading-tight text-slate-600">
                                  {ev.startTime || ''}
                                </div>
                                <div className="truncate text-[11px] font-extrabold leading-tight text-slate-900">
                                  {ev.title}
                                </div>
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        </div>
      </section>

      {/* 選択日の予定一覧（月間表示時に表示・左右スワイプで日付移動） */}
      {viewMode === 'month' && (
        <section
          ref={selectedEventsSectionRef}
          onTouchStart={handleDayTouchStart}
          onTouchMove={handleDayTouchMove}
          onTouchEnd={handleDayTouchEnd}
          onTouchCancel={resetDaySwipe}
          className="liquid-glass scroll-mt-20 overflow-hidden rounded-3xl p-5"
        >
          <div
            style={{
              transform:
                dayDragOffsetX !== 0 ? `translateX(${dayDragOffsetX}px)` : undefined,
              transition: dayDragOffsetX === 0 ? 'transform 180ms ease-out' : 'none',
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5 text-slate-700" />
                <h3 className="text-base font-black text-slate-900">
                  {selectedDate.replace(/-/g, '/')} の予定
                </h3>
              </div>
              <span className="text-[11px] font-bold text-slate-400">
                ← スワイプで日移動 →
              </span>
            </div>

          {selectedEvents.length === 0 ? (
            <div className="rounded-2xl bg-slate-900/5 px-4 py-4 text-sm font-bold text-slate-500">
              予定はありません
            </div>
          ) : (
            <ul className="space-y-2.5">
              {selectedEvents.map((ev) => {
                const evColor = getSafeCalColor(ev.calendarColor);
                return (
                  <li key={`${ev.calendarUrl || ''}-${ev.uid}-${ev.date}`}>
                    <button
                      type="button"
                      onClick={() => setDetailEvent(ev)}
                      style={{
                        backgroundColor: `${evColor}22`,
                        borderLeft: `4px solid ${evColor}`,
                      }}
                      className="flex w-full items-start gap-3 rounded-2xl p-4 text-left transition active:scale-[0.99]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-base font-extrabold text-slate-900">
                          {ev.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-600">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {ev.allDay
                              ? '終日'
                              : `${ev.startTime || ''}${ev.endTime ? ` 〜 ${ev.endTime}` : ''}`}
                          </span>
                          {ev.calendarName && (
                            <span className="inline-flex items-center gap-1">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: evColor }}
                              />
                              {ev.calendarName}
                            </span>
                          )}
                          {ev.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {ev.location}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          </div>
        </section>
      )}

      {/* 予定詳細・ルート案内・編集・削除モーダル */}
      <FloatingModal
        open={Boolean(detailEvent)}
        onClose={() => setDetailEvent(null)}
        title="予定の詳細"
      >
        {detailEvent && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              {detailEvent.calendarName && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/5 px-3 py-1 text-xs font-extrabold text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: getSafeCalColor(detailEvent.calendarColor) }}
                  />
                  {detailEvent.calendarName}
                </div>
              )}
              <div className="text-xl font-black text-slate-900">{detailEvent.title}</div>
            </div>
            <div className="space-y-1.5 text-sm font-bold text-slate-600">
              <div>日付: {detailEvent.date.replace(/-/g, '/')}</div>
              <div>
                時間:{' '}
                {detailEvent.allDay
                  ? '終日'
                  : `${detailEvent.startTime || ''} 〜 ${detailEvent.endTime || ''}`}
              </div>
              {detailEvent.location && (
                <div className="flex items-start gap-1.5 pt-1">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <span>{detailEvent.location}</span>
                </div>
              )}
              {detailEvent.memo && (
                <div className="mt-2 whitespace-pre-wrap rounded-2xl bg-slate-900/5 p-3 text-slate-700">
                  {detailEvent.memo}
                </div>
              )}
            </div>

            {detailEvent.location && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <a
                  href={`https://maps.apple.com/?daddr=${encodeURIComponent(
                    detailEvent.location
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-sky-500/15 px-3 py-3 text-sm font-extrabold text-sky-900 transition active:scale-[0.99]"
                >
                  <Navigation className="h-4 w-4 shrink-0" />
                  Apple Map
                </a>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                    detailEvent.location
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-500/15 px-3 py-3 text-sm font-extrabold text-emerald-900 transition active:scale-[0.99]"
                >
                  <Navigation className="h-4 w-4 shrink-0" />
                  Google Map
                </a>
              </div>
            )}

            {/* このイベントの写真（アルバム連携） */}
            {(() => {
              const eventPhotos = photos.filter((p) => p.eventUid === detailEvent.uid);
              return (
                <div className="rounded-2xl bg-slate-900/5 p-3.5">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-600">
                      この予定の写真（{eventPhotos.length}枚）
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const target = detailEvent;
                        setDetailEvent(null);
                        onOpenAddEventPhoto(target);
                      }}
                      className="flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white transition active:scale-95"
                    >
                      <ImagePlus className="h-4 w-4" />
                      写真を追加
                    </button>
                  </div>
                  {eventPhotos.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {eventPhotos.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPreviewPhoto(p)}
                          className="aspect-square overflow-hidden rounded-xl bg-slate-200"
                        >
                          <img
                            src={p.url}
                            alt={p.caption || detailEvent.title}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const target = detailEvent;
                  setDetailEvent(null);
                  onEditEvent(target);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3.5 text-base font-extrabold text-white transition active:scale-[0.99]"
              >
                <Pencil className="h-4 w-4" />
                この予定を編集
              </button>

              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={deleting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500/10 px-4 py-3.5 text-base font-extrabold text-rose-700 transition active:scale-[0.99] disabled:opacity-50"
              >
                <Trash2 className="h-5 w-5" />
                {deleting ? '削除中...' : 'この予定を iCloud から削除'}
              </button>
            </div>
          </div>
        )}
      </FloatingModal>

      {/* イベント写真拡大モーダル */}
      <FloatingModal
        open={Boolean(previewPhoto)}
        onClose={() => setPreviewPhoto(null)}
        title="写真"
      >
        {previewPhoto && (
          <div className="space-y-3">
            <img
              src={previewPhoto.url}
              alt={previewPhoto.caption || previewPhoto.takenDate}
              className="max-h-[60dvh] w-full rounded-2xl bg-slate-100 object-contain"
            />
            {previewPhoto.caption && (
              <div className="text-sm font-bold text-slate-700">
                {previewPhoto.caption}
              </div>
            )}
          </div>
        )}
      </FloatingModal>

      <DeleteConfirmModal
        open={confirmDeleteOpen && Boolean(detailEvent)}
        title="予定の削除"
        description="この予定を iCloud カレンダーから削除しますか？削除すると元に戻せません。"
        itemName={detailEvent?.title}
        deleting={deleting}
        onCancel={() => {
          if (!deleting) setConfirmDeleteOpen(false);
        }}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          void handleDelete();
        }}
      />
    </div>
  );
}
