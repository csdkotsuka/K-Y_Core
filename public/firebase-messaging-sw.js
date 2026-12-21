const PENDING_NAV_CACHE = 'ky-core-notif-nav-v1';
const PENDING_NAV_KEY = '/__ky_pending_nav';

function sanitizeTargetUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '/messages';
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed, self.location.origin);
    if (parsed.origin === self.location.origin) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // ignore invalid URL
  }
  return '/messages';
}

function extractTargetUrl(payload) {
  const data = (payload && payload.data) || {};
  const candidate =
    data.url ||
    data.link ||
    (payload && payload.fcmOptions && payload.fcmOptions.link) ||
    (payload &&
      payload.webpush &&
      payload.webpush.fcm_options &&
      payload.webpush.fcm_options.link) ||
    (payload && payload.notification && payload.notification.click_action);
  return sanitizeTargetUrl(candidate);
}

async function savePendingNavigation(targetUrl) {
  try {
    const cache = await caches.open(PENDING_NAV_CACHE);
    await cache.put(
      PENDING_NAV_KEY,
      new Response(JSON.stringify({ url: targetUrl, at: Date.now() }), {
        headers: { 'Content-Type': 'application/json' },
      })
    );
  } catch {
    // ignore cache errors
  }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: '新着メッセージ', body: event.data.text() } };
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || 'かずひろ＆ゆうアプリ';
  const body = notif.body || data.body || '新しいメッセージが届きました';
  const targetUrl = extractTargetUrl(payload);

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: targetUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = sanitizeTargetUrl(
    event.notification.data && event.notification.data.url
  );
  const absoluteUrl = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    (async () => {
      // iOS PWA で postMessage や openWindow のパスが無視されるケースに備えて保存する
      await savePendingNavigation(targetUrl);

      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const sameOriginClients = clientList.filter((c) => {
        try {
          return new URL(c.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });
      const targetClient = sameOriginClients[0] || clientList[0];

      if (targetClient) {
        if ('focus' in targetClient) {
          try {
            await targetClient.focus();
          } catch {
            // ignore focus failure on mobile WebViews
          }
        }
        if ('postMessage' in targetClient) {
          targetClient.postMessage({
            type: 'KY_NOTIFICATION_NAVIGATE',
            url: targetUrl,
          });
          return targetClient;
        }
        if ('navigate' in targetClient) {
          return targetClient.navigate(absoluteUrl).catch(() => undefined);
        }
        return targetClient;
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(absoluteUrl);
      }
      return undefined;
    })()
  );
});
