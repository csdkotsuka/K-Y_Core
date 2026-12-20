const RELOAD_GUARD_KEY = 'ky_core_reloaded_build_id';

/**
 * URL に付与されたキャッシュバスター用クエリ (?_v=...) を履歴に残さず除去する
 */
export function stripCacheBustQuery(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('_v')) {
      url.searchParams.delete('_v');
      const clean = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(window.history.state, '', clean || '/');
    }
  } catch {
    // ignore URL parse errors
  }
}

/**
 * Service Worker / Cache Storage を更新・破棄したうえで
 * iOS PWA の HTTP ディスクキャッシュを回避して最新 HTML を再取得する
 */
export async function forceHardReloadToLatest(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.update().catch(() => undefined)));
    }
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map((name) => caches.delete(name)));
    }
  } catch {
    // キャッシュ削除に失敗しても強制リロードを実行する
  }

  const url = new URL(window.location.href);
  url.searchParams.set('_v', String(Date.now()));
  window.location.replace(url.toString());
}

/**
 * サーバー上の /version.json を確認し、新しいビルドが公開されていれば自動更新する
 */
export async function checkForNewAppVersion(): Promise<void> {
  if (typeof window === 'undefined' || typeof __APP_BUILD_ID__ === 'undefined') return;

  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return;
    const data = (await res.json()) as { buildId?: string };
    const latestId = typeof data?.buildId === 'string' ? data.buildId.trim() : '';
    if (!latestId || latestId === __APP_BUILD_ID__) return;

    // 短時間での無限リロードを防止しつつ、時間が経ってから再開した際は再試行する
    try {
      const rawGuard = window.sessionStorage.getItem(RELOAD_GUARD_KEY);
      if (rawGuard) {
        const parsed = JSON.parse(rawGuard) as { id?: string; at?: number };
        if (
          parsed.id === latestId &&
          typeof parsed.at === 'number' &&
          Date.now() - parsed.at < 5 * 60 * 1000
        ) {
          return;
        }
      }
      window.sessionStorage.setItem(
        RELOAD_GUARD_KEY,
        JSON.stringify({ id: latestId, at: Date.now() })
      );
    } catch {
      // sessionStorage が使えない環境は無視
    }

    await forceHardReloadToLatest();
  } catch {
    // オフライン・一時的なネットワークエラー時は何もしない
  }
}
