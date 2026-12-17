import type { ChangelogItem } from './changelogService';

export const BASE_CHANGELOG_ITEMS: ChangelogItem[] = [
  {
    "sha": "d00c174",
    "date": "2026-12-17",
    "summary": "設定ページの更新履歴をアプリ全体・機能タグ付きに改善（会計設定からは削除）"
  },
  {
    "sha": "fcc84f9",
    "date": "2026-12-17",
    "summary": "全体の設定ページ（/passkey）にも更新履歴を表示"
  },
  {
    "sha": "ef16b1f",
    "date": "2026-12-17",
    "summary": "設定ページにGitHub/Cloudflare連携の更新履歴セクションを追加"
  },
  {
    "sha": "397bd00",
    "date": "2026-12-17",
    "summary": "実践スタジオに「使いかた」ページを追加"
  },
  {
    "sha": "e22a160",
    "date": "2026-12-17",
    "summary": "Prevent iOS PWA from reverting to cached old version with no-cache HTML headers and auto version check"
  },
  {
    "sha": "e15460c",
    "date": "2026-12-17",
    "summary": "Portal FloatingModal to document.body above bottom nav and fix flex scroll body"
  },
  {
    "sha": "e2dc552",
    "date": "2026-12-17",
    "summary": "Cap wide-screen layout max width to max-w-4xl (896px)"
  },
  {
    "sha": "8ad26ef",
    "date": "2026-12-17",
    "summary": "Update PSPO stores list to latest (add Tsujimachi, Yuwatari 2, Mishima, Kawanoe, Marunaka Toyo; remove closed Sakuragi)"
  },
  {
    "sha": "07f582a",
    "date": "2026-12-17",
    "summary": "Lock html/body scroll and use inner scroll container so bottom nav stays fixed on all pages"
  },
  {
    "sha": "40f5556",
    "date": "2026-12-16",
    "summary": "Use full responsive width across all features on wide screens"
  },
  {
    "sha": "29ded8e",
    "date": "2026-12-16",
    "summary": "Keep bottom nav fixed via document.body portal and GPU layer"
  },
  {
    "sha": "66600b5",
    "date": "2026-12-16",
    "summary": "Narrow invoice PDF content width and restore app max-w-md"
  },
  {
    "sha": "14f4c6a",
    "date": "2026-12-16",
    "summary": "Narrow overall app container width further to 350px"
  },
  {
    "sha": "10b3c45",
    "date": "2026-12-16",
    "summary": "Narrow overall app container width from max-w-md to max-w-sm"
  },
  {
    "sha": "093cf2a",
    "date": "2026-12-16",
    "summary": "Simplify Mochikun toggle label by removing （ネコ）"
  },
  {
    "sha": "549a8ab",
    "date": "2026-12-16",
    "summary": "Normalize message sender names, add read receipts, widen chat area, and support long-press delete"
  },
  {
    "sha": "e824802",
    "date": "2026-12-16",
    "summary": "Archive exported invoice PDFs to Firebase and add History viewer tab"
  },
  {
    "sha": "8da9573",
    "date": "2026-12-16",
    "summary": "Fix message multiline/delete confirmation and add direct 1-page invoice PDF download"
  },
  {
    "sha": "8ff3e92",
    "date": "2026-12-16",
    "summary": "Center PSPO map popup on open and add companion display ON/OFF toggle"
  },
  {
    "sha": "4a19848",
    "date": "2026-12-16",
    "summary": "Improve PSPO mobile map height and bottom scroll clearance above nav bar"
  },
  {
    "sha": "2b654d9",
    "date": "2026-12-16",
    "summary": "Fix PSPO search keyboard blur, map popup overview, and duplicate store entry"
  },
  {
    "sha": "13a88dc",
    "date": "2026-12-16",
    "summary": "feat: かずひろログイン時に裕子＆ツーショット写真を背景にうっすらクロスフェード表示"
  },
  {
    "sha": "8089556",
    "date": "2026-12-16",
    "summary": "Integrate P・SPO Store Navigator app and compact menu buttons"
  },
  {
    "sha": "2ab0012",
    "date": "2026-12-16",
    "summary": "feat: 裕子ログイン時にもちくん（ネコ）を画面内で動き回るアニメーション表示"
  },
  {
    "sha": "ad4dfd6",
    "date": "2026-12-16",
    "summary": "Default receipt modal to income and support editing saved transactions"
  },
  {
    "sha": "573e804",
    "date": "2026-12-16",
    "summary": "Fix fetchTransactions query failing without Firestore composite index"
  },
  {
    "sha": "5215f49",
    "date": "2026-12-16",
    "summary": "Add remarks field to receipt scan modal and transaction detail view"
  },
  {
    "sha": "a16331d",
    "date": "2026-12-16",
    "summary": "Simplify invoice presets to base items and bind bank info strictly to sender"
  },
  {
    "sha": "bbb4979",
    "date": "2026-12-16",
    "summary": "Seed invoice line item presets from Excel and PDF files"
  },
  {
    "sha": "3d6c336",
    "date": "2026-12-16",
    "summary": "Add remaining entries from second Excel template to invoice seed data"
  },
  {
    "sha": "af2203b",
    "date": "2026-12-16",
    "summary": "Update invoice PDF template to match Miyoshi PDF and seed Excel/PDF parties"
  },
  {
    "sha": "0e43b6d",
    "date": "2026-12-16",
    "summary": "Add invoice generator v1 with Firebase party/item presets and PDF print output"
  },
  {
    "sha": "7f41e74",
    "date": "2026-12-15",
    "summary": "Shift header phone and avatar icons left for iPhone Duo overlay"
  },
  {
    "sha": "bd01d8c",
    "date": "2026-12-15",
    "summary": "Prevent duplicate events when moving calendar categories"
  },
  {
    "sha": "387a300",
    "date": "2026-12-15",
    "summary": "Fix iCloud CalDAV calendar move using MOVE and UID-conflict-safe fallback"
  },
  {
    "sha": "3b734ff",
    "date": "2026-12-15",
    "summary": "Allow changing target calendar when editing a calendar event"
  },
  {
    "sha": "198a183",
    "date": "2026-12-15",
    "summary": "Increase height of add-photo button in calendar event modal"
  },
  {
    "sha": "7f6cd94",
    "date": "2026-12-15",
    "summary": "Sort album photos by calendar date and shooting order"
  },
  {
    "sha": "965fce9",
    "date": "2026-12-15",
    "summary": "feat: セミナー実践・ビジネス設計スタジオ（実践スタジオ）をLiquid Glass UI＋Firebase同期で統合"
  },
  {
    "sha": "000dc5b",
    "date": "2026-12-15",
    "summary": "feat: GPSいまここ送信、画像自動消去日時設定、ウィッシュリストのご褒美・おねだりチケット機能を追加"
  },
  {
    "sha": "13b13dd",
    "date": "2026-12-15",
    "summary": "複数カレンダー取得をPromise.allSettled化し選択中ピルにチェック表示を追加"
  },
  {
    "sha": "e195b62",
    "date": "2026-12-15",
    "summary": "電話モーダルの無効なURLスキームを修正し、tel発信＋長押し/デフォルト通話設定案内へ改善"
  },
  {
    "sha": "2f0213a",
    "date": "2026-12-14",
    "summary": "相手が追加・更新した項目の未読バッジをメニューボタンとメニュー一覧に表示"
  },
  {
    "sha": "419133b",
    "date": "2026-12-14",
    "summary": "ヘッダーにRakuten Linkパートナー発信ボタン・電話モーダルを追加"
  },
  {
    "sha": "63a5551",
    "date": "2026-12-14",
    "summary": "下部メニューを画面最下部に固定し、背後の文字被り・モーダル表示中のスクロールを防止"
  },
  {
    "sha": "3dbd9db",
    "date": "2026-12-14",
    "summary": "ログインアカウントと右上アイコン・イラストが常に一致するよう修正"
  },
  {
    "sha": "eb54b6c",
    "date": "2026-12-14",
    "summary": "領収書登録の保存時undefinedエラー修正・画像圧縮・エラー表示位置改善"
  },
  {
    "sha": "b232654",
    "date": "2026-12-14",
    "summary": "共有スペース機能（ファイル・リンク・テキスト共有、グループ管理・投稿者絞り込み）を追加"
  },
  {
    "sha": "853419b",
    "date": "2026-12-14",
    "summary": "カレンダー・ウィッシュリスト・ToDo・アルバムの追加/更新時にもプッシュ通知を送信"
  },
  {
    "sha": "21ec4d5",
    "date": "2026-12-14",
    "summary": "月間カレンダーで複数予定の日をタップ時に予定一覧へ自動スクロール"
  },
  {
    "sha": "85951a0",
    "date": "2026-12-14",
    "summary": "カレンダー更新ボタンのキャッシュ回避・未取得時リトライ・同期中スピナー表示を追加"
  },
  {
    "sha": "9bd444c",
    "date": "2026-12-13",
    "summary": "Mac & iPhoneガイドにパスワードの作り方・保存方法を追加"
  },
  {
    "sha": "630cf23",
    "date": "2026-12-13",
    "summary": "セキュリティ強化: API認証・入力検証・ヘッダー付与・Firebaseルール雛形追加"
  },
  {
    "sha": "43f324c",
    "date": "2026-12-13",
    "summary": "カレンダーを複数選択トグル・色分け表示に対応し、初期表示ですべての予定を表示"
  }
];
