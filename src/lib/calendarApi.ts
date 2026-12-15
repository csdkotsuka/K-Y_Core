import type { User } from 'firebase/auth';
import type {
  CalendarEvent,
  CreateCalendarEventPayload,
  ICloudCalendar,
  UpdateCalendarEventPayload,
} from '../types/calendar';

async function authFetchJson<T>(
  user: User,
  url: string,
  init?: RequestInit
): Promise<T> {
  const idToken = await user.getIdToken();
  const res = await fetch(url, {
    cache: 'no-store',
    ...init,
    headers: {
      Authorization: `Bearer ${idToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `カレンダー通信エラー (${res.status})`);
  }
  return data;
}

export async function fetchICloudCalendars(user: User): Promise<ICloudCalendar[]> {
  const data = await authFetchJson<{ calendars: ICloudCalendar[] }>(
    user,
    `/api/calendar/list?_t=${Date.now()}`
  );
  return data.calendars;
}

export async function fetchICloudEvents(
  user: User,
  calendarUrl: string,
  year: number,
  month: number
): Promise<CalendarEvent[]> {
  const params = new URLSearchParams({
    calendarUrl,
    year: String(year),
    month: String(month),
    _t: String(Date.now()),
  });
  const data = await authFetchJson<{ events: CalendarEvent[] }>(
    user,
    `/api/calendar/events?${params.toString()}`
  );
  return data.events;
}

export async function createICloudEvent(
  user: User,
  payload: CreateCalendarEventPayload
): Promise<void> {
  await authFetchJson<{ created: boolean }>(user, '/api/calendar/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateICloudEvent(
  user: User,
  payload: UpdateCalendarEventPayload
): Promise<{ updated: boolean; href?: string }> {
  return authFetchJson<{ updated: boolean; href?: string }>(
    user,
    '/api/calendar/events',
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteICloudEvent(
  user: User,
  eventUrl: string
): Promise<void> {
  await authFetchJson<{ deleted: boolean }>(user, '/api/calendar/events/delete', {
    method: 'POST',
    body: JSON.stringify({ eventUrl }),
  });
}
