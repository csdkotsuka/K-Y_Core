export interface ChangelogItem {
  sha: string;
  date: string; // YYYY-MM-DD
  summary: string;
  feature?: string;
}

export interface ChangelogResponse {
  source: 'github' | 'build' | 'none';
  items: ChangelogItem[];
}

export type FeatureTag =
  | '実践スタジオ'
  | 'P・SPO'
  | '請求書'
  | '会計・収支'
  | 'カレンダー'
  | 'メッセージ'
  | '共有スペース'
  | 'ウィッシュリスト'
  | 'アルバム'
  | 'ガイド'
  | '設定・認証'
  | '全体UI';

const KNOWN_JAPANESE_SUMMARIES: Record<string, { feature: FeatureTag; text: string }> = {
  e22a160: { feature: '全体UI', text: 'iOS PWAで古いキャッシュに戻る問題を修正（自動バージョン確認）' },
  e15460c: { feature: '全体UI', text: 'モーダルを下部ナビより前面に表示し、スクロール挙動を修正' },
  e2dc552: { feature: '全体UI', text: '大画面での最大表示幅を896pxに調整' },
  '8ad26ef': { feature: 'P・SPO', text: '店舗一覧を最新化（辻町・湯渡2・三島・川之江・マルナカ東予を追加、桜木を削除）' },
  '07f582a': { feature: '全体UI', text: '全ページで下部ナビが常に固定表示されるようスクロール構造を改善' },
  '40f5556': { feature: '全体UI', text: '大画面でのレスポンシブ横幅対応' },
  '29ded8e': { feature: '全体UI', text: '下部ナビゲーションの固定表示を安定化' },
  '66600b5': { feature: '請求書', text: '請求書PDFの横幅を調整' },
  '14f4c6a': { feature: '全体UI', text: 'アプリ全体の表示幅を調整（350px）' },
  '10b3c45': { feature: '全体UI', text: 'アプリ全体の表示幅をスリム化' },
  '093cf2a': { feature: '全体UI', text: 'もちくん表示トグルの表記をシンプル化' },
  '549a8ab': { feature: 'メッセージ', text: '送信者名の統一、既読表示、チャット欄拡大、長押し削除に対応' },
  e824802: { feature: '請求書', text: '出力した請求書PDFをFirebaseに自動保存し「履歴」タブを追加' },
  '8da9573': { feature: '請求書', text: '1ページPDFの直接ダウンロードに対応（メッセージの複数行・削除確認も改善）' },
  '8ff3e92': { feature: 'P・SPO', text: 'マップの吹き出しを中央表示に調整（背景・キャラ表示ON/OFFも追加）' },
  '4a19848': { feature: 'P・SPO', text: 'スマホでのマップ高さと下部スクロール余白を改善' },
  '2b654d9': { feature: 'P・SPO', text: '店舗検索時のキーボード挙動・マップ概要・重複店舗を修正' },
  '13a88dc': { feature: '全体UI', text: 'かずひろログイン時に裕子＆ツーショット写真を背景にうっすら表示' },
  '8089556': { feature: 'P・SPO', text: 'P・SPO 店舗ナビ機能を統合し、メニューボタンをコンパクト化' },
  '2ab0012': { feature: '全体UI', text: '裕子ログイン時にもちくん（ネコ）が画面内で動くアニメーションを追加' },
  ad4dfd6: { feature: '会計・収支', text: '領収書モーダルの初期値を収入にし、保存済み明細の編集に対応' },
  '573e804': { feature: '会計・収支', text: '取引履歴の取得クエリを修正' },
  '5215f49': { feature: '会計・収支', text: '領収書スキャンと明細詳細に「備考」欄を追加' },
  a16331d: { feature: '請求書', text: '請求書プリセットを整理し、振込先口座を発行元ごとに自動切替' },
  bbb4979: { feature: '請求書', text: '請求書の品目プリセット初期データを登録' },
  '3d6c336': { feature: '請求書', text: '2つ目のExcelテンプレートの項目を請求書初期データに追加' },
  af2203b: { feature: '請求書', text: '請求書PDFレイアウトを調整し、取引先初期データを登録' },
  '0e43b6d': { feature: '請求書', text: '請求書作成機能を新規追加（取引先・品目プリセット・PDF出力）' },
  '7f41e74': { feature: '全体UI', text: 'iPhone表示向けにヘッダーの電話・アイコン位置を調整' },
  bd01d8c: { feature: 'カレンダー', text: 'カレンダー移動時の予定重複を防止' },
  '387a300': { feature: 'カレンダー', text: 'iCloudカレンダー間の予定移動を安定化' },
  '3b734ff': { feature: 'カレンダー', text: '予定の編集中に移動先カレンダーを変更可能に' },
  '198a183': { feature: 'カレンダー', text: '予定モーダルの写真追加ボタンを押しやすく拡大' },
  '7f6cd94': { feature: 'アルバム', text: 'アルバム写真を日付・撮影順に並び替え' },
};

export function detectFeatureTag(summary: string, sha?: string): {
  feature: FeatureTag;
  displaySummary: string;
} {
  const shortSha = (sha || '').slice(0, 7);
  if (shortSha && KNOWN_JAPANESE_SUMMARIES[shortSha]) {
    return {
      feature: KNOWN_JAPANESE_SUMMARIES[shortSha].feature,
      displaySummary: KNOWN_JAPANESE_SUMMARIES[shortSha].text,
    };
  }

  const s = summary.trim();
  const lower = s.toLowerCase();

  if (s.includes('実践スタジオ')) return { feature: '実践スタジオ', displaySummary: s };
  if (lower.includes('pspo') || s.includes('P・SPO')) return { feature: 'P・SPO', displaySummary: s };
  if (lower.includes('invoice') || s.includes('請求書')) return { feature: '請求書', displaySummary: s };
  if (
    lower.includes('receipt') ||
    lower.includes('transaction') ||
    s.includes('領収書') ||
    s.includes('会計')
  ) {
    return { feature: '会計・収支', displaySummary: s };
  }
  if (lower.includes('calendar') || lower.includes('caldav') || s.includes('カレンダー')) {
    return { feature: 'カレンダー', displaySummary: s };
  }
  if (
    lower.includes('message') ||
    s.includes('メッセージ') ||
    s.includes('電話') ||
    s.includes('Rakuten Link') ||
    s.includes('GPSいまここ')
  ) {
    return { feature: 'メッセージ', displaySummary: s };
  }
  if (s.includes('共有スペース')) return { feature: '共有スペース', displaySummary: s };
  if (s.includes('ウィッシュリスト')) return { feature: 'ウィッシュリスト', displaySummary: s };
  if (lower.includes('album') || s.includes('アルバム')) return { feature: 'アルバム', displaySummary: s };
  if (s.includes('Mac & iPhoneガイド')) return { feature: 'ガイド', displaySummary: s };
  if (
    lower.includes('passkey') ||
    s.includes('設定') ||
    s.includes('更新履歴') ||
    s.includes('セキュリティ') ||
    s.includes('ログインアカウント') ||
    s.includes('プッシュ通知') ||
    s.includes('未読バッジ')
  ) {
    return { feature: '設定・認証', displaySummary: s };
  }

  return { feature: '全体UI', displaySummary: s };
}

import { BASE_CHANGELOG_ITEMS } from './changelogHistory';

const GITHUB_BROWSER_URL =
  'https://api.github.com/repos/csdkotsuka/K-Y_Core/commits?per_page=100&sha=main';

function formatJstDate(isoDate?: string): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function mergeChangelogItems(
  primary: ChangelogItem[],
  fallback: ChangelogItem[]
): ChangelogItem[] {
  const seen = new Set<string>();
  const merged: ChangelogItem[] = [];
  for (const item of [...primary, ...fallback]) {
    const key = item.sha ? item.sha.slice(0, 7) : `${item.date}:${item.summary}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ ...item, sha: item.sha.slice(0, 7) });
  }
  return merged;
}

export async function fetchChangelog(): Promise<ChangelogResponse> {
  let fetchedItems: ChangelogItem[] = [];
  let source: 'github' | 'build' = 'build';

  try {
    const res = await fetch('/api/changelog', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as Partial<ChangelogResponse>;
      if (Array.isArray(data.items) && data.items.length > 0) {
        fetchedItems = data.items;
        source = data.source === 'github' ? 'github' : 'build';
      }
    }
  } catch {
    // ignore
  }

  if (source !== 'github') {
    try {
      const ghRes = await fetch(GITHUB_BROWSER_URL, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (ghRes.ok) {
        const commits = (await ghRes.json()) as Array<{
          sha?: string;
          commit?: {
            message?: string;
            author?: { date?: string };
            committer?: { date?: string };
          };
        }>;
        const ghItems = commits
          .map((c) => {
            const summary = (c.commit?.message || '').split('\n')[0]?.trim() || '';
            const date = formatJstDate(
              c.commit?.author?.date || c.commit?.committer?.date
            );
            return {
              sha: (c.sha || '').slice(0, 7),
              date,
              summary,
            };
          })
          .filter((item) => item.date && item.summary);
        if (ghItems.length > 0) {
          fetchedItems = ghItems;
          source = 'github';
        }
      }
    } catch {
      // ignore
    }
  }

  if (fetchedItems.length === 0) {
    try {
      const res = await fetch('/changelog.json', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as Partial<ChangelogResponse>;
        if (Array.isArray(data.items) && data.items.length > 0) {
          fetchedItems = data.items;
        }
      }
    } catch {
      // ignore
    }
  }

  return {
    source,
    items: mergeChangelogItems(fetchedItems, BASE_CHANGELOG_ITEMS),
  };
}
