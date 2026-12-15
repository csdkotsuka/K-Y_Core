import { useEffect, useState, type FormEvent } from 'react';
import { FloatingModal } from './FloatingModal';
import type {
  CalendarEvent,
  CreateCalendarEventPayload,
  ICloudCalendar,
  UpdateCalendarEventPayload,
} from '../types/calendar';

interface CalendarEventModalProps {
  open: boolean;
  initialDate: string;
  initialEvent?: CalendarEvent | null;
  calendars: ICloudCalendar[];
  defaultCalendarUrl: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateCalendarEventPayload) => Promise<void>;
  onUpdate?: (payload: UpdateCalendarEventPayload) => Promise<void>;
}

export function CalendarEventModal({
  open,
  initialDate,
  initialEvent,
  calendars,
  defaultCalendarUrl,
  onClose,
  onSubmit,
  onUpdate,
}: CalendarEventModalProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate);
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [location, setLocation] = useState('');
  const [memo, setMemo] = useState('');
  const [targetCalendarUrl, setTargetCalendarUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = Boolean(initialEvent);

  useEffect(() => {
    if (!open) return;
    if (initialEvent) {
      setTitle(initialEvent.title);
      setDate(initialEvent.date);
      setAllDay(initialEvent.allDay);
      setStartTime(initialEvent.startTime || '10:00');
      setEndTime(initialEvent.endTime || '11:00');
      setLocation(initialEvent.location || '');
      setMemo(initialEvent.memo || '');
      setTargetCalendarUrl(
        initialEvent.calendarUrl || defaultCalendarUrl || calendars[0]?.url || ''
      );
    } else {
      setTitle('');
      setDate(initialDate);
      setAllDay(false);
      setStartTime('10:00');
      setEndTime('11:00');
      setLocation('');
      setMemo('');
      setTargetCalendarUrl(defaultCalendarUrl || calendars[0]?.url || '');
    }
    setError(null);
  }, [open, initialDate, initialEvent, defaultCalendarUrl, calendars]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      if (initialEvent && onUpdate) {
        await onUpdate({
          eventUrl: initialEvent.href,
          uid: initialEvent.uid,
          calendarUrl: targetCalendarUrl || initialEvent.calendarUrl,
          sourceCalendarUrl: initialEvent.calendarUrl,
          title: title.trim(),
          date,
          allDay,
          startTime: allDay ? undefined : startTime,
          endTime: allDay ? undefined : endTime,
          location: location.trim() || undefined,
          memo: memo.trim() || undefined,
        });
      } else if (targetCalendarUrl) {
        await onSubmit({
          calendarUrl: targetCalendarUrl,
          title: title.trim(),
          date,
          allDay,
          startTime: allDay ? undefined : startTime,
          endTime: allDay ? undefined : endTime,
          location: location.trim() || undefined,
          memo: memo.trim() || undefined,
        });
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEditing
            ? '予定の更新に失敗しました。'
            : '予定の追加に失敗しました。'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FloatingModal
      open={open}
      onClose={onClose}
      title={isEditing ? '予定を編集' : '予定を追加'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {calendars.length > 0 && (
          <div>
            <div className="mb-1.5 text-xs font-extrabold text-slate-500">
              {isEditing ? 'カレンダー' : '登録先カレンダー'}
            </div>
            <div className="flex flex-wrap gap-2">
              {calendars.map((cal) => {
                const selected = cal.url === targetCalendarUrl;
                return (
                  <button
                    key={cal.id}
                    type="button"
                    onClick={() => setTargetCalendarUrl(cal.url)}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                      selected
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-900/5 text-slate-700'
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
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
            タイトル
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例：打ち合わせ、買い物"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
            日付
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-900/5 px-4 py-3">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="h-5 w-5 accent-slate-900"
          />
          <span className="text-base font-bold text-slate-800">終日</span>
        </label>

        {!allDay && (
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-extrabold text-slate-600">
                開始
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-extrabold text-slate-600">
                終了
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full min-w-0 max-w-full appearance-none rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
            場所（任意）
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="例：渋谷、自宅"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-700">
            メモ（任意）
          </label>
          <textarea
            rows={2}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || (!isEditing && !targetCalendarUrl)}
          className="w-full rounded-2xl bg-slate-900 px-5 py-4 text-base font-extrabold text-white transition active:scale-[0.99] disabled:opacity-50"
        >
          {submitting
            ? 'iCloud に保存中...'
            : isEditing
              ? '変更を保存する'
              : '予定を追加する'}
        </button>
      </form>
    </FloatingModal>
  );
}
