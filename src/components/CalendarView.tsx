import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Navigation,
  Pencil,
  Trash2,
} from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import type { CalendarEvent, ICloudCalendar } from '../types/calendar';

export type CalendarViewMode = 'month' | 'week';

interface CalendarViewProps {
  year: number;
  month: number; // 1-12
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (date: string) => void;
  viewMode: CalendarViewMode;
  onChangeViewMode: (mode: CalendarViewMode) => void;
  calendars: ICloudCalendar[];
  selectedCalendarUrl: string | null;
  onSelectCalendar: (url: string) => void;
  events: CalendarEvent[];
  loading: boolean;
  error: string | null;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (eventUrl: string) => Promise<void>;
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function formatYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function getWeekDates(baseYmd: string): Array<{ ymd: string; day: number; month: number; weekdayIdx: number }> {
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

export function CalendarView({
  year,
  month,
  selectedDate,
  onSelectDate,
  viewMode,
  onChangeViewMode,
  calendars,
  selectedCalendarUrl,
  onSelectCalendar,
  events,
  loading,
  error,
  onEditEvent,
  onDeleteEvent,
}: CalendarViewProps) {
  const [detailEvent, setDetailEvent] = useState<CalendarEvent | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const activeCalendar = calendars.find((c) => c.url === selectedCalendarUrl);
  const calColor =
    activeCalendar?.color && /^#[0-9a-fA-F]{6}$/.test(activeCalendar.color)
      ? activeCalendar.color
      : '#0ea5e9';
  const calSoftBg = `${calColor}22`;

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
      {/* カレンダー選択ピル */}
      {calendars.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {calendars.map((cal) => {
            const active = cal.url === selectedCalendarUrl;
            return (
              <button
                key={cal.id}
                type="button"
                onClick={() => onSelectCalendar(cal.url)}
                className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-extrabold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow'
                    : 'liquid-glass-pill text-slate-800'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: cal.color }}
                />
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
      <section className="liquid-glass rounded-3xl p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-slate-900">
              {year}年{month}月
            </h2>
            {loading && (
              <span className="text-xs font-bold text-slate-500">同期中...</span>
            )}
          </div>

          {/* 月間 / 週間 切り替え */}
          <div className="flex rounded-full bg-slate-900/10 p-1">
            <button
              type="button"
              onClick={() => onChangeViewMode('month')}
              className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${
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
              className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${
                viewMode === 'week'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              週間
            </button>
          </div>
        </div>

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
                    onClick={() => onSelectDate(cell.ymd!)}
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
                      {dayEvents.map((ev) => (
                        <div
                          key={`${ev.uid}-${ev.date}`}
                          style={
                            !isSelected
                              ? {
                                  backgroundColor: calSoftBg,
                                  borderLeft: `2px solid ${calColor}`,
                                }
                              : undefined
                          }
                          className={`w-full truncate rounded px-1 py-0.5 text-[10px] font-bold leading-tight ${
                            isSelected ? 'bg-white/20 text-white' : 'text-slate-900'
                          }`}
                        >
                          {ev.title}
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="space-y-2">
            {weekDays.map((wd) => {
              const isSelected = wd.ymd === selectedDate;
              const isToday = wd.ymd === todayStr;
              const dayEvents = eventsByDate.get(wd.ymd) || [];
              return (
                <div
                  key={wd.ymd}
                  onClick={() => onSelectDate(wd.ymd)}
                  className={`cursor-pointer rounded-2xl p-3 transition ${
                    isSelected
                      ? 'bg-slate-900/5 ring-2 ring-slate-900'
                      : isToday
                        ? 'bg-sky-500/10 ring-1 ring-sky-500/30'
                        : 'bg-white/55'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-black ${
                          wd.weekdayIdx === 0
                            ? 'text-rose-600'
                            : wd.weekdayIdx === 6
                              ? 'text-sky-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {wd.month}/{wd.day}（{WEEKDAYS[wd.weekdayIdx]}）
                      </span>
                      {isToday && (
                        <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-extrabold text-sky-900">
                          今日
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-slate-400">
                      {dayEvents.length > 0 ? `${dayEvents.length}件` : ''}
                    </span>
                  </div>

                  {dayEvents.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {dayEvents.map((ev) => (
                        <button
                          key={`${ev.uid}-${ev.date}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDate(wd.ymd);
                            setDetailEvent(ev);
                          }}
                          style={{
                            backgroundColor: calSoftBg,
                            borderLeft: `3px solid ${calColor}`,
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition active:scale-[0.99]"
                        >
                          <span className="truncate text-sm font-extrabold text-slate-900">
                            {ev.title}
                          </span>
                          <span className="shrink-0 text-xs font-bold text-slate-600">
                            {ev.allDay ? '終日' : ev.startTime || ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 選択日の予定一覧（月間表示時に表示） */}
      {viewMode === 'month' && (
        <section className="liquid-glass rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-slate-700" />
            <h3 className="text-base font-black text-slate-900">
              {selectedDate.replace(/-/g, '/')} の予定
            </h3>
          </div>

          {selectedEvents.length === 0 ? (
            <div className="rounded-2xl bg-slate-900/5 px-4 py-4 text-sm font-bold text-slate-500">
              予定はありません
            </div>
          ) : (
            <ul className="space-y-2.5">
              {selectedEvents.map((ev) => (
                <li key={`${ev.uid}-${ev.date}`}>
                  <button
                    type="button"
                    onClick={() => setDetailEvent(ev)}
                    style={{
                      backgroundColor: calSoftBg,
                      borderLeft: `4px solid ${calColor}`,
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
              ))}
            </ul>
          )}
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
            <div className="text-xl font-black text-slate-900">{detailEvent.title}</div>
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
                onClick={handleDelete}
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
    </div>
  );
}
