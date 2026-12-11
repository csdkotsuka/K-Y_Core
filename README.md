# かずひろ＆ゆうアプリ（K-Y Core）

2人での収益プール・各自の確定申告・将来の合同会社（LLC）設立まで対応するモバイルファースト収支管理＆コアアプリです。

## 主な特徴
- **ライト基調 + iOS Liquid Glass風透過UI**: 下部のフローティング透過ボトムバーと大きめタップ領域
- **迷子にならない構造**: 左上のハンバーガーメニューから機能（アプリモジュール）を選択
- **レシートAI自動仕訳**: Cloudflare Pages Functions (`/api/scan-receipt`) + Gemini 2.5 Flash で税率（8%/10%）・インボイス・区分を自動抽出
- **ブラウザ非保存**: Firestore (`memoryLocalCache`) + Auth (`inMemoryPersistence`) で端末ローカルに業務データを残さない設計
- **Passkey（WebAuthn）対応準備**: `/api/auth/passkey-*` の受け皿を用意済み

## 環境変数設定

### フロントエンド（`.env` / Cloudflare Pages ビルド環境変数）
`.env.example` を参照して Firebase の設定値を入力してください。

### Cloudflare Pages Functions（シークレット）
- `GEMINI_API_KEY`: Gemini API キー

## コマンド
```bash
npm install
npm run dev
npm run build
```
