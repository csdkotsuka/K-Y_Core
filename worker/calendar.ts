import { parseServiceAccount, verifyFirebaseIdToken, type PasskeyEnv } from './passkey';

export interface CalendarEnv extends PasskeyEnv {
  ICLOUD_APPLE_ID?: string;
  ICLOUD_APP_PASSWORD?: string;
}

export interface ICloudCalendarInfo {
  id: string;
  name: string;
  color: string;
  url: string;
}

export interface ParsedCalendarEvent {
  uid: string;
  href: string;
  title: string;
  date: string; // YYYY-MM-DD (JST)
  endDate: string; // YYYY-MM-DD (JST)
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  allDay: boolean;
  location?: string;
  memo?: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function assertIcloudUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (
    parsed.protocol !== 'https:' ||
    (parsed.hostname !== 'caldav.icloud.com' && !parsed.hostname.endsWith('.icloud.com'))
  ) {
    throw new Error('許可されていないカレンダー URL です。');
  }
  return parsed;
}

function resolveUrl(base: string, href: string): string {
  return new URL(href, base).toString();
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function extractTagBlocks(xml: string, tagName: string): string[] {
  const re = new RegExp(
    `<(?:[a-zA-Z0-9_-]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${tagName}>`,
    'gi'
  );
  const results: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) {
    results.push(match[1]);
  }
  return results;
}

function extractFirstTag(xml: string, tagName: string): string | null {
  const blocks = extractTagBlocks(xml, tagName);
  return blocks.length > 0 ? decodeXmlEntities(blocks[0].trim()) : null;
}

async function caldavFetch(
  url: string,
  authHeader: string,
  init: RequestInit
): Promise<{ status: number; text: string; finalUrl: string }> {
  let currentUrl = url;
  for (let i = 0; i < 5; i++) {
    assertIcloudUrl(currentUrl);
    const res = await fetch(currentUrl, {
      ...init,
      headers: {
        Authorization: authHeader,
        'User-Agent': 'KY-Core-App/1.0',
        ...(init.headers as Record<string, string> | undefined),
      },
      redirect: 'manual',
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('Location');
      if (!loc) {
        throw new Error(`リダイレクト先が不明です (${res.status})`);
      }
      currentUrl = resolveUrl(currentUrl, loc);
      continue;
    }

    const text = await res.text();
    return { status: res.status, text, finalUrl: currentUrl };
  }
  throw new Error('リダイレクト回数が上限を超えました。');
}

async function discoverCalendarHome(authHeader: string): Promise<string> {
  const rootUrl = 'https://caldav.icloud.com/';
  const principalXml = `<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:">
  <D:prop>
    <D:current-user-principal />
  </D:prop>
</D:propfind>`;

  const pRes = await caldavFetch(rootUrl, authHeader, {
    method: 'PROPFIND',
    headers: {
      Depth: '0',
      'Content-Type': 'application/xml; charset=utf-8',
    },
    body: principalXml,
  });

  if (pRes.status === 401 || pRes.status === 403) {
    throw new Error(
      'iCloud の認証に失敗しました。Apple ID またはアプリ用パスワードを確認してください。'
    );
  }
  if (pRes.status < 200 || pRes.status >= 300) {
    throw new Error(`iCloud 接続エラー (${pRes.status})`);
  }

  const principalBlock = extractFirstTag(pRes.text, 'current-user-principal');
  const principalHref = principalBlock ? extractFirstTag(principalBlock, 'href') : null;
  if (!principalHref) {
    throw new Error('iCloud Principal URL を取得できませんでした。');
  }
  const principalUrl = resolveUrl(pRes.finalUrl, principalHref);

  const homeXml = `<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">
  <D:prop>
    <C:calendar-home-set />
  </D:prop>
</D:propfind>`;

  const hRes = await caldavFetch(principalUrl, authHeader, {
    method: 'PROPFIND',
    headers: {
      Depth: '0',
      'Content-Type': 'application/xml; charset=utf-8',
    },
    body: homeXml,
  });

  if (hRes.status < 200 || hRes.status >= 300) {
    throw new Error(`iCloud カレンダーホーム取得エラー (${hRes.status})`);
  }

  const homeBlock = extractFirstTag(hRes.text, 'calendar-home-set');
  const homeHref = homeBlock ? extractFirstTag(homeBlock, 'href') : null;
  if (!homeHref) {
    throw new Error('iCloud カレンダーホーム URL を取得できませんでした。');
  }
  return resolveUrl(hRes.finalUrl, homeHref);
}

async function listICloudCalendars(authHeader: string): Promise<ICloudCalendarInfo[]> {
  const homeUrl = await discoverCalendarHome(authHeader);
  const listXml = `<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" xmlns:A="http://apple.com/ns/ical/">
  <D:prop>
    <D:resourcetype />
    <D:displayname />
    <A:calendar-color />
    <C:supported-calendar-component-set />
  </D:prop>
</D:propfind>`;

  const res = await caldavFetch(homeUrl, authHeader, {
    method: 'PROPFIND',
    headers: {
      Depth: '1',
      'Content-Type': 'application/xml; charset=utf-8',
    },
    body: listXml,
  });

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`カレンダー一覧取得エラー (${res.status})`);
  }

  const responses = extractTagBlocks(res.text, 'response');
  const calendars: ICloudCalendarInfo[] = [];

  for (const block of responses) {
    const href = extractFirstTag(block, 'href');
    const resourceType = extractFirstTag(block, 'resourcetype') || '';
    const isCalendar = /<(?:[a-zA-Z0-9_-]+:)?calendar(?:\s|\/|>)/i.test(resourceType);
    if (!href || !isCalendar) continue;

    const supported = extractFirstTag(block, 'supported-calendar-component-set') || '';
    if (supported && !/name=["']VEVENT["']/i.test(supported)) continue;

    const name = extractFirstTag(block, 'displayname') || '名称未設定カレンダー';
    const rawColor = extractFirstTag(block, 'calendar-color') || '#0ea5e9';
    const color = /^#[0-9a-fA-F]{6}/.test(rawColor) ? rawColor.slice(0, 7) : '#0ea5e9';
    const fullUrl = resolveUrl(res.finalUrl, href);

    calendars.push({
      id: fullUrl,
      name,
      color,
      url: fullUrl,
    });
  }

  return calendars;
}

function unfoldIcs(ics: string): string[] {
  return ics.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
}

function unescapeIcsText(text: string): string {
  return text
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function parseIcsDateTimeToJst(
  rawVal: string,
  params: string
): { date: string; time?: string; allDay: boolean } | null {
  const val = rawVal.trim();
  const isDateOnly = /VALUE=DATE\b/i.test(params) || /^\d{8}$/.test(val);
  if (isDateOnly && /^\d{8}$/.test(val)) {
    return {
      date: `${val.slice(0, 4)}-${val.slice(4, 6)}-${val.slice(6, 8)}`,
      allDay: true,
    };
  }

  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i.exec(val);
  if (!m) return null;

  const [, y, mo, d, h, mi, s, isUtc] = m;
  if (isUtc) {
    const utcMs = Date.UTC(
      Number(y),
      Number(mo) - 1,
      Number(d),
      Number(h),
      Number(mi),
      Number(s)
    );
    const jst = new Date(utcMs + 9 * 60 * 60 * 1000);
    const yyyy = jst.getUTCFullYear();
    const mm = String(jst.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(jst.getUTCDate()).padStart(2, '0');
    const hh = String(jst.getUTCHours()).padStart(2, '0');
    const min = String(jst.getUTCMinutes()).padStart(2, '0');
    return {
      date: `${yyyy}-${mm}-${dd}`,
      time: `${hh}:${min}`,
      allDay: false,
    };
  }

  return {
    date: `${y}-${mo}-${d}`,
    time: `${h}:${mi}`,
    allDay: false,
  };
}

function parseVEvents(icsText: string, href: string): ParsedCalendarEvent[] {
  const lines = unfoldIcs(icsText);
  const events: ParsedCalendarEvent[] = [];
  let inEvent = false;
  let current: Record<string, { value: string; params: string }> = {};

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      inEvent = false;
      const startEntry = current['DTSTART'];
      const endEntry = current['DTEND'];
      if (startEntry) {
        const start = parseIcsDateTimeToJst(startEntry.value, startEntry.params);
        if (start) {
          const end = endEntry
            ? parseIcsDateTimeToJst(endEntry.value, endEntry.params)
            : null;
          events.push({
            uid: current['UID']?.value || href,
            href,
            title: unescapeIcsText(current['SUMMARY']?.value || '（タイトルなし）'),
            date: start.date,
            endDate: end?.date || start.date,
            startTime: start.time,
            endTime: end?.time,
            allDay: start.allDay,
            location: current['LOCATION']?.value
              ? unescapeIcsText(current['LOCATION'].value)
              : undefined,
            memo: current['DESCRIPTION']?.value
              ? unescapeIcsText(current['DESCRIPTION'].value)
              : undefined,
          });
        }
      }
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const left = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const semiIdx = left.indexOf(';');
    const propName = (semiIdx >= 0 ? left.slice(0, semiIdx) : left).toUpperCase();
    const params = semiIdx >= 0 ? left.slice(semiIdx + 1) : '';
    current[propName] = { value, params };
  }

  return events;
}

function toCaldavUtcTimestamp(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0) - 9 * 60 * 60 * 1000;
  const dt = new Date(utcMs);
  return (
    String(dt.getUTCFullYear()) +
    String(dt.getUTCMonth() + 1).padStart(2, '0') +
    String(dt.getUTCDate()).padStart(2, '0') +
    'T' +
    String(dt.getUTCHours()).padStart(2, '0') +
    String(dt.getUTCMinutes()).padStart(2, '0') +
    '00Z'
  );
}

function addDaysToYmd(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return (
    String(dt.getUTCFullYear()) +
    String(dt.getUTCMonth() + 1).padStart(2, '0') +
    String(dt.getUTCDate()).padStart(2, '0')
  );
}

function formatNowUtcStamp(): string {
  const dt = new Date();
  return (
    String(dt.getUTCFullYear()) +
    String(dt.getUTCMonth() + 1).padStart(2, '0') +
    String(dt.getUTCDate()).padStart(2, '0') +
    'T' +
    String(dt.getUTCHours()).padStart(2, '0') +
    String(dt.getUTCMinutes()).padStart(2, '0') +
    String(dt.getUTCSeconds()).padStart(2, '0') +
    'Z'
  );
}

const ALLOWED_CALENDAR_NAMES = ['和宏＆裕子', 'ネオファミリー', 'フォーデイズ'];

function normalizeCalendarName(name: string): string {
  return name.trim().replace(/&/g, '＆');
}

async function getAllowedCalendars(authHeader: string): Promise<ICloudCalendarInfo[]> {
  const allCalendars = await listICloudCalendars(authHeader);
  return allCalendars
    .filter((cal) =>
      ALLOWED_CALENDAR_NAMES.includes(normalizeCalendarName(cal.name))
    )
    .sort(
      (a, b) =>
        ALLOWED_CALENDAR_NAMES.indexOf(normalizeCalendarName(a.name)) -
        ALLOWED_CALENDAR_NAMES.indexOf(normalizeCalendarName(b.name))
    );
}

async function assertAllowedCalendarTarget(
  authHeader: string,
  targetUrl: string
): Promise<void> {
  const parsedTarget = assertIcloudUrl(targetUrl);
  const allowed = await getAllowedCalendars(authHeader);
  const isAllowed = allowed.some((cal) => {
    const calParsed = new URL(cal.url);
    if (calParsed.origin !== parsedTarget.origin) return false;
    const basePath = calParsed.pathname.endsWith('/')
      ? calParsed.pathname
      : `${calParsed.pathname}/`;
    return (
      parsedTarget.pathname === calParsed.pathname ||
      parsedTarget.pathname.startsWith(basePath)
    );
  });
  if (!isAllowed) {
    throw new Error('許可されていないカレンダーへのアクセスです。');
  }
}

interface EventInput {
  uid: string;
  title: string;
  date: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  location?: string;
  memo?: string;
}

function sanitizeUid(uid: string): string {
  const cleaned = uid.replace(/[\r\n\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned || !/^[a-zA-Z0-9._@-]+$/.test(cleaned)) {
    throw new Error('予定 UID の形式が不正です。');
  }
  return cleaned;
}

function assertValidYmd(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error('日付の形式が不正です (YYYY-MM-DD)。');
  }
  return dateStr;
}

function assertValidHm(timeStr: string): string {
  if (!/^\d{2}:\d{2}$/.test(timeStr)) {
    throw new Error('時刻の形式が不正です (HH:mm)。');
  }
  return timeStr;
}

function buildVEventIcs(input: EventInput): string {
  const safeUid = sanitizeUid(input.uid);
  const safeDate = assertValidYmd(input.date);
  const compactDate = safeDate.replace(/-/g, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KY-Core-App//CalDAV//JP',
    'BEGIN:VEVENT',
    `UID:${safeUid}`,
    `DTSTAMP:${formatNowUtcStamp()}`,
  ];

  if (input.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${compactDate}`);
    lines.push(`DTEND;VALUE=DATE:${addDaysToYmd(safeDate, 1)}`);
  } else {
    const startT = assertValidHm(input.startTime || '09:00');
    const endT = assertValidHm(input.endTime || '10:00');
    lines.push(`DTSTART:${toCaldavUtcTimestamp(safeDate, startT)}`);
    lines.push(`DTEND:${toCaldavUtcTimestamp(safeDate, endT)}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(input.title.trim())}`);
  if (input.location?.trim()) {
    lines.push(`LOCATION:${escapeIcsText(input.location.trim())}`);
  }
  if (input.memo?.trim()) {
    lines.push(`DESCRIPTION:${escapeIcsText(input.memo.trim())}`);
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export async function handleCalendarRequest(
  request: Request,
  env: CalendarEnv,
  pathname: string,
  url: URL
): Promise<Response | null> {
  if (!pathname.startsWith('/api/calendar')) {
    return null;
  }

  if (!env.ICLOUD_APPLE_ID || !env.ICLOUD_APP_PASSWORD) {
    return json(
      { error: 'ICLOUD_APPLE_ID または ICLOUD_APP_PASSWORD が未設定です。' },
      503
    );
  }

  try {
    const sa = parseServiceAccount(env);
    await verifyFirebaseIdToken(request, sa.project_id, env.ALLOWED_EMAILS);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : '認証が必要です。' },
      401
    );
  }

  const authHeader = `Basic ${btoa(`${env.ICLOUD_APPLE_ID.trim()}:${env.ICLOUD_APP_PASSWORD.trim()}`)}`;

  try {
    // 1. カレンダー一覧（指定された共有カレンダーのみ）
    if (pathname === '/api/calendar/list' && request.method === 'GET') {
      const calendars = await getAllowedCalendars(authHeader);
      return json({ calendars });
    }

    // 2. 指定月の予定一覧
    if (pathname === '/api/calendar/events' && request.method === 'GET') {
      const calendarUrl = url.searchParams.get('calendarUrl');
      const year = Number(url.searchParams.get('year'));
      const month = Number(url.searchParams.get('month'));
      if (!calendarUrl || !year || !month) {
        return json({ error: 'calendarUrl, year, month が必要です。' }, 400);
      }
      await assertAllowedCalendarTarget(authHeader, calendarUrl);

      const startDt = new Date(Date.UTC(year, month - 1, 1 - 7, 0, 0, 0));
      const endDt = new Date(Date.UTC(year, month, 1 + 7, 0, 0, 0));
      const fmtUtc = (d: Date) =>
        `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(
          d.getUTCDate()
        ).padStart(2, '0')}T000000Z`;

      const queryXml = `<?xml version="1.0" encoding="utf-8" ?>
<C:calendar-query xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">
  <D:prop>
    <D:getetag />
    <C:calendar-data />
  </D:prop>
  <C:filter>
    <C:comp-filter name="VCALENDAR">
      <C:comp-filter name="VEVENT">
        <C:time-range start="${fmtUtc(startDt)}" end="${fmtUtc(endDt)}" />
      </C:comp-filter>
    </C:comp-filter>
  </C:filter>
</C:calendar-query>`;

      const res = await caldavFetch(calendarUrl, authHeader, {
        method: 'REPORT',
        headers: {
          Depth: '1',
          'Content-Type': 'application/xml; charset=utf-8',
        },
        body: queryXml,
      });

      if (res.status < 200 || res.status >= 300) {
        throw new Error(`予定の取得に失敗しました (${res.status})`);
      }

      const responses = extractTagBlocks(res.text, 'response');
      const events: ParsedCalendarEvent[] = [];
      for (const block of responses) {
        const href = extractFirstTag(block, 'href');
        const icsData = extractFirstTag(block, 'calendar-data');
        if (!href || !icsData) continue;
        const fullHref = resolveUrl(res.finalUrl, href);
        events.push(...parseVEvents(icsData, fullHref));
      }

      events.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
        return (a.startTime || '').localeCompare(b.startTime || '');
      });

      return json({ events });
    }

    // 3. 予定追加
    if (pathname === '/api/calendar/events' && request.method === 'POST') {
      const body = (await request.json()) as {
        calendarUrl: string;
        title: string;
        date: string;
        allDay: boolean;
        startTime?: string;
        endTime?: string;
        location?: string;
        memo?: string;
      };

      if (!body.calendarUrl || !body.title?.trim() || !body.date) {
        return json({ error: 'カレンダー・タイトル・日付は必須です。' }, 400);
      }
      await assertAllowedCalendarTarget(authHeader, body.calendarUrl);

      const uid = crypto.randomUUID();
      const baseCal = body.calendarUrl.endsWith('/')
        ? body.calendarUrl
        : `${body.calendarUrl}/`;
      const eventUrl = `${baseCal}${uid}.ics`;
      const icsBody = buildVEventIcs({
        uid,
        title: body.title,
        date: body.date,
        allDay: body.allDay,
        startTime: body.startTime,
        endTime: body.endTime,
        location: body.location,
        memo: body.memo,
      });

      const putRes = await caldavFetch(eventUrl, authHeader, {
        method: 'PUT',
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'If-None-Match': '*',
        },
        body: icsBody,
      });

      if (putRes.status < 200 || putRes.status >= 300) {
        throw new Error(`予定の作成に失敗しました (${putRes.status})`);
      }

      return json({ created: true, href: eventUrl, uid });
    }

    // 4. 予定更新（カレンダー移動にも対応）
    if (pathname === '/api/calendar/events' && request.method === 'PUT') {
      const body = (await request.json()) as {
        eventUrl: string;
        uid: string;
        calendarUrl?: string;
        sourceCalendarUrl?: string;
        title: string;
        date: string;
        allDay: boolean;
        startTime?: string;
        endTime?: string;
        location?: string;
        memo?: string;
      };

      if (!body.eventUrl || !body.uid || !body.title?.trim() || !body.date) {
        return json({ error: 'eventUrl・uid・タイトル・日付は必須です。' }, 400);
      }
      await assertAllowedCalendarTarget(authHeader, body.eventUrl);

      const icsBody = buildVEventIcs({
        uid: body.uid,
        title: body.title,
        date: body.date,
        allDay: body.allDay,
        startTime: body.startTime,
        endTime: body.endTime,
        location: body.location,
        memo: body.memo,
      });

      const currentParentCal = body.eventUrl.replace(/\/[^/]+$/, '');
      const sourceCal = (body.sourceCalendarUrl || currentParentCal).replace(/\/+$/, '');
      const targetCal = body.calendarUrl ? body.calendarUrl.replace(/\/+$/, '') : '';
      const isMovingCalendar = Boolean(targetCal && targetCal !== sourceCal && targetCal !== currentParentCal);

      if (isMovingCalendar && body.calendarUrl) {
        await assertAllowedCalendarTarget(authHeader, body.calendarUrl);
        const baseCal = body.calendarUrl.endsWith('/')
          ? body.calendarUrl
          : `${body.calendarUrl}/`;
        const safeUid = sanitizeUid(body.uid);
        const newEventUrl = `${baseCal}${encodeURIComponent(safeUid)}.ics`;

        // 1) WebDAV MOVE を試す（iCloud 同一アカウント内のカレンダー移動）
        const moveRes = await caldavFetch(body.eventUrl, authHeader, {
          method: 'MOVE',
          headers: {
            Destination: newEventUrl,
            Overwrite: 'T',
          },
        });
        if (moveRes.status >= 200 && moveRes.status < 300) {
          const putAfterMove = await caldavFetch(newEventUrl, authHeader, {
            method: 'PUT',
            headers: {
              'Content-Type': 'text/calendar; charset=utf-8',
            },
            body: icsBody,
          });
          if (putAfterMove.status >= 200 && putAfterMove.status < 300) {
            return json({ updated: true, href: newEventUrl });
          }
          throw new Error(`予定の移動後の更新に失敗しました (${putAfterMove.status})`);
        }

        // 2) PUT -> DELETE を試す
        const putRes = await caldavFetch(newEventUrl, authHeader, {
          method: 'PUT',
          headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            'If-None-Match': '*',
          },
          body: icsBody,
        });
        if (putRes.status >= 200 && putRes.status < 300) {
          const delRes = await caldavFetch(body.eventUrl, authHeader, {
            method: 'DELETE',
          });
          if (delRes.status < 200 || (delRes.status >= 300 && delRes.status !== 404)) {
            throw new Error(`移動元カレンダーからの削除に失敗しました (${delRes.status})`);
          }
          return json({ updated: true, href: newEventUrl });
        }

        // 3) iCloud の UID 重複制限 (403/409/412) 回避のため、バックアップ取得 -> 元削除 -> 移動先へ PUT
        const backupRes = await caldavFetch(body.eventUrl, authHeader, {
          method: 'GET',
        });
        const backupIcs =
          backupRes.status >= 200 && backupRes.status < 300 ? backupRes.text : null;

        const delOldRes = await caldavFetch(body.eventUrl, authHeader, {
          method: 'DELETE',
        });
        if (delOldRes.status < 200 || (delOldRes.status >= 300 && delOldRes.status !== 404)) {
          throw new Error(
            `予定の移動に失敗しました (MOVE ${moveRes.status} / PUT ${putRes.status} / DELETE ${delOldRes.status})`
          );
        }

        const putRetryRes = await caldavFetch(newEventUrl, authHeader, {
          method: 'PUT',
          headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
          },
          body: icsBody,
        });
        if (putRetryRes.status >= 200 && putRetryRes.status < 300) {
          return json({ updated: true, href: newEventUrl });
        }

        // 失敗時は元イベントを復元
        if (backupIcs) {
          await caldavFetch(body.eventUrl, authHeader, {
            method: 'PUT',
            headers: {
              'Content-Type': 'text/calendar; charset=utf-8',
            },
            body: backupIcs,
          }).catch(() => undefined);
        }

        throw new Error(`予定の移動に失敗しました (${putRetryRes.status})`);
      }

      const putRes = await caldavFetch(body.eventUrl, authHeader, {
        method: 'PUT',
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
        },
        body: icsBody,
      });

      if (putRes.status < 200 || putRes.status >= 300) {
        throw new Error(`予定の更新に失敗しました (${putRes.status})`);
      }

      return json({ updated: true, href: body.eventUrl });
    }

    // 4. 予定削除
    if (pathname === '/api/calendar/events/delete' && request.method === 'POST') {
      const body = (await request.json()) as { eventUrl?: string };
      if (!body.eventUrl) {
        return json({ error: 'eventUrl が必要です。' }, 400);
      }
      await assertAllowedCalendarTarget(authHeader, body.eventUrl);

      const delRes = await caldavFetch(body.eventUrl, authHeader, {
        method: 'DELETE',
      });

      if (delRes.status < 200 || (delRes.status >= 300 && delRes.status !== 404)) {
        throw new Error(`予定の削除に失敗しました (${delRes.status})`);
      }
      return json({ deleted: true });
    }

    return json({ error: 'Not found' }, 404);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'カレンダー処理中にエラーが発生しました。' },
      500
    );
  }
}
