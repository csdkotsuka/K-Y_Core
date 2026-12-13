export type GuideCategory =
  | 'all'
  | 'folders'
  | 'shortcuts'
  | 'diff'
  | 'iphone'
  | 'faq';

export interface GuideQuickTag {
  label: string;
  query: string;
}

export interface GuideFlowItem {
  question: string;
  answer: string;
  note: string;
}

export interface GuideFolderItem {
  id: string;
  emoji: string;
  name: string;
  subtitle: string;
  role: string;
  merit: string;
  caution: string;
  examples: string;
  keywords: string;
}

export interface GuideShortcutRow {
  label: string;
  keys: string[];
  winNote?: string;
}

export interface GuideShortcutGroup {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  rows: GuideShortcutRow[];
  keywords: string;
}

export interface GuideCardItem {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  points: string[];
  keywords: string;
}

export interface GuideFaqItem {
  id: string;
  question: string;
  answer: string;
  keywords: string;
}

export const GUIDE_QUICK_TAGS: GuideQuickTag[] = [
  { label: 'どこに保存？', query: '保存' },
  { label: 'コピペ', query: 'コピー' },
  { label: 'スクショ', query: 'スクショ' },
  { label: '右クリック', query: '右クリック' },
  { label: 'かな/英数', query: '日本語' },
  { label: '×ボタン', query: '閉じ' },
  { label: 'iPhone連携', query: 'iPhone' },
  { label: 'ウィジェット', query: 'ウィジェット' },
  { label: '楽天Link', query: '楽天Link' },
  { label: 'Remote', query: 'Remote' },
  { label: 'パスワード', query: 'パスワード' },
];

export const GUIDE_FLOW_ITEMS: GuideFlowItem[] = [
  {
    question: 'ネットから落としたばかり',
    answer: 'ダウンロード',
    note: '一時置き場。大事なものは移動しよう',
  },
  {
    question: 'かずひろと一緒に見たい',
    answer: 'かずひろ＆ゆう',
    note: '数秒〜数分で自動共有される',
  },
  {
    question: '自分用でiPhoneからも見たい',
    answer: 'iCloud Drive / 書類',
    note: 'Apple同士の連携が一番スムーズ',
  },
  {
    question: '容量が大きい・他の人にも送る',
    answer: 'Google Drive',
    note: '15GBまで無料でバックアップにも安心',
  },
];

export const GUIDE_FOLDERS: GuideFolderItem[] = [
  {
    id: 'folder-shared',
    emoji: '🤝',
    name: 'かずひろ＆ゆう',
    subtitle: 'Google Driveの共有フォルダ',
    role: '二人の「共有ボックス」',
    merit: '入れるだけでかずひろの画面にも自動で届く',
    caution: '相手も見たり消したりできるので私用メモは入れない',
    examples: '領収書・旅行の予定・一緒に編集する資料',
    keywords: 'かずひろ ゆう 共有 フォルダ Google Drive 保存',
  },
  {
    id: 'folder-docs',
    emoji: '📄',
    name: '書類',
    subtitle: '自分専用のメイン引き出し',
    role: '自分の「机の引き出し」',
    merit: '自分用の書類を整理する基本の場所（iPhoneとも同期可）',
    caution: '誰かに渡すときは「かずひろ＆ゆう」へコピーする',
    examples: '履歴書・家計簿・自分で作った書類',
    keywords: '書類 ドキュメント 自分 保存 フォルダ',
  },
  {
    id: 'folder-downloads',
    emoji: '📥',
    name: 'ダウンロード',
    subtitle: 'ネットから来たものの郵便受け',
    role: '一時的な「仮置き場」',
    merit: 'ネットから落としたものはまずここを見ればある',
    caution: '溜め込まず、必要なものだけ移動して不要分はゴミ箱へ',
    examples: '落としたばかりのPDF・画像・インストーラー',
    keywords: 'ダウンロード 一時 仮置き ネット 保存 フォルダ 消す',
  },
  {
    id: 'folder-icloud',
    emoji: '☁️',
    name: 'iCloud Drive',
    subtitle: 'iPhone 17eと直結する棚',
    role: 'iPhone「ファイル」と直結',
    merit: 'Macで入れたPDFを外でiPhoneからすぐ開ける',
    caution: '無料枠5GBを超えると容量不足の通知が出る',
    examples: '外出先で見たいチケットPDF・メモ・大事なもの',
    keywords: 'iCloud Drive アイクラウド iPhone 同期 保存 フォルダ',
  },
  {
    id: 'folder-gdrive',
    emoji: '🟢',
    name: 'Google Drive',
    subtitle: '大容量・共有もできる保管庫',
    role: '大容量の「ネット倉庫」',
    merit: '無料15GB。別のPCやスマホからも取り出せる',
    caution: 'オフライン（機内など）では開けないファイルがある',
    examples: '重めの動画・写真まとめ・バックアップ',
    keywords: 'Google Drive グーグルドライブ 保存 フォルダ 共有',
  },
];

export const GUIDE_SHORTCUT_GROUPS: GuideShortcutGroup[] = [
  {
    id: 'sc-edit',
    emoji: '✂️',
    title: '事務作業の定番ワザ',
    subtitle: 'Winの Ctrl → Macは ⌘ Command',
    keywords: 'コピー 貼り付け ペースト 切り取り 元に戻す 保存 全選択 検索 ショートカット',
    rows: [
      { label: 'コピー', keys: ['⌘', 'C'], winNote: 'Ctrl + C' },
      { label: '貼り付け', keys: ['⌘', 'V'], winNote: 'Ctrl + V' },
      { label: '切り取り（文字）', keys: ['⌘', 'X'], winNote: 'Ctrl + X' },
      { label: '1つ前に戻す', keys: ['⌘', 'Z'], winNote: 'Ctrl + Z' },
      { label: 'すべて選択', keys: ['⌘', 'A'], winNote: 'Ctrl + A' },
      { label: '上書き保存', keys: ['⌘', 'S'], winNote: 'Ctrl + S' },
      { label: 'ページ内検索', keys: ['⌘', 'F'], winNote: 'Ctrl + F' },
      { label: '新規フォルダ作成', keys: ['⌘', 'Shift', 'N'], winNote: 'Ctrl + Shift + N' },
    ],
  },
  {
    id: 'sc-input',
    emoji: 'あ',
    title: '文字入力・消し方',
    subtitle: '半角/全角キーを探さなくてOK',
    keywords: '日本語 英語 切り替え かな 英数 文字 削除 Delete バックスペース 変換 絵文字',
    rows: [
      { label: '日本語にする', keys: ['かな'], winNote: 'スペースの右' },
      { label: '英語・半角にする', keys: ['英数'], winNote: 'スペースの左' },
      { label: '左の文字を消す', keys: ['delete'], winNote: 'BackSpace' },
      { label: '右の文字を消す', keys: ['fn', 'delete'], winNote: 'Delete' },
      { label: 'カタカナに変換', keys: ['control', 'K'], winNote: 'または fn+F7' },
      { label: '絵文字を出す', keys: ['🌐'], winNote: '左下の地球儀キー' },
    ],
  },
  {
    id: 'sc-screen',
    emoji: '📸',
    title: 'スクショ・画面操作',
    subtitle: '覚えておくと一気にラクになる',
    keywords: 'スクショ スクリーンショット 画面 閉じる 終了 検索 ファイル 移動 ゴミ箱',
    rows: [
      { label: '範囲を選んでスクショ', keys: ['⌘', 'Shift', '4'], winNote: 'Win + Shift + S' },
      { label: '画面全体をスクショ', keys: ['⌘', 'Shift', '3'], winNote: '自動保存' },
      { label: 'ファイルをゴミ箱へ', keys: ['⌘', 'delete'], winNote: 'Delete単体では消えない' },
      { label: '画面・タブを閉じる', keys: ['⌘', 'W'] },
      { label: 'アプリを完全終了', keys: ['⌘', 'Q'], winNote: 'Alt + F4' },
      { label: 'Macの中を検索', keys: ['⌘', 'Space'], winNote: 'アプリもファイルも一発' },
      { label: 'アプリを切り替え', keys: ['⌘', 'Tab'], winNote: 'Alt + Tab' },
    ],
  },
];

export const GUIDE_DIFF_ITEMS: GuideCardItem[] = [
  {
    id: 'diff-close',
    emoji: '🔴',
    title: '左上の「×」では終了しない',
    subtitle: 'ウィンドウを閉じただけ',
    points: [
      'Macは「×」を押しても裏でアプリが動き続けます。',
      '完全に終わらせたいときは ⌘ + Q を押します。',
    ],
    keywords: '赤い 閉じる ×ボタン 終了 アプリ 残る',
  },
  {
    id: 'diff-rightclick',
    emoji: '✌️',
    title: '右クリックは「2本指タップ」',
    subtitle: 'マウスがなくてもOK',
    points: [
      'トラックパッドを2本指でトンとタップ（またはクリック）。',
      'control キーを押しながらクリックでも同じです。',
    ],
    keywords: '右クリック トラックパッド 2本指 タップ',
  },
  {
    id: 'diff-rename',
    emoji: '✏️',
    title: '名前変更は return キー',
    subtitle: 'F2キーではありません',
    points: [
      'ファイルを選んで return（Enter）を1回押すと名前変更。',
      '開くときはダブルクリックか ⌘ + O です。',
    ],
    keywords: '名前 変更 リネーム F2 Enter return',
  },
  {
    id: 'diff-menubar',
    emoji: '⬆️',
    title: '「ファイル」「編集」は一番上',
    subtitle: 'ウィンドウの中ではなく天井にある',
    points: [
      '今使っているアプリのメニューが画面最上部のバーに出ます。',
      '迷ったらまず画面の一番上を見てみて！',
    ],
    keywords: 'メニューバー 上 リボン 設定',
  },
  {
    id: 'diff-green',
    emoji: '🟢',
    title: '緑ボタンで別画面に行ったら',
    subtitle: '全画面モードの戻り方',
    points: [
      'esc キーを押すか、3本指でトラックパッドを左右にスワイプ。',
      '画面最上部にカーソルを当てて緑ボタンをもう一度押しても戻ります。',
    ],
    keywords: '緑 フルスクリーン 最大化 戻らない 迷子',
  },
  {
    id: 'diff-eject',
    emoji: '⏏️',
    title: 'USB・白い箱（.dmg）の外し方',
    subtitle: 'そのまま抜かないで！',
    points: [
      'Finderの横の ⏏（取り出し）マークを押す。',
      'または2本指タップ →「取り出す」を選んでから外します。',
    ],
    keywords: 'USB dmg 取り出し 外す ゴミ箱',
  },
];

export const GUIDE_IPHONE_ITEMS: GuideCardItem[] = [
  {
    id: 'ip-clipboard',
    emoji: '🪄',
    title: 'iPhoneでコピー → Macで貼付',
    subtitle: '文字や写真がそのままワープ',
    points: [
      'iPhoneでコピーした直後に、Macで ⌘ + V するだけで貼り付きます。',
      '逆（Macでコピー → iPhoneで貼付）もOK！LINEメモ不要です。',
    ],
    keywords: 'iPhone コピー ペースト ワープ ユニバーサル クリップボード',
  },
  {
    id: 'ip-airdrop',
    emoji: '📡',
    title: 'AirDropで一瞬で送る',
    subtitle: '写真もPDFもケーブルいらず',
    points: [
      '共有ボタン（□に↑）→「AirDrop」→「ゆうのMacBook Air」を選ぶだけ。',
      'Macの「ダウンロード」フォルダにすぐ届きます。',
    ],
    keywords: 'AirDrop エアドロップ 写真 送る iPhone',
  },
  {
    id: 'ip-calendar',
    emoji: '📅',
    title: 'かずひろとの共有カレンダー',
    subtitle: '予定は自動で両方に出る',
    points: [
      '二人の予定を入れるときは、カレンダーの種類が「共有カレンダー」になっているかだけ確認！',
    ],
    keywords: 'カレンダー 共有 かずひろ 予定 スマホ',
  },
  {
    id: 'ip-control',
    emoji: '🎛️',
    title: 'コントロールセンター設定',
    subtitle: '画面右上から下にスワイプ',
    points: [
      '開いた状態で左上の「＋」（または空白を長押し）→「コントロールを追加」。',
      'ライト・タイマー・電卓などを好きな位置・サイズに置けます。',
    ],
    keywords: 'コントロールセンター 設定 iPhone Wi-Fi Bluetooth 明るさ 音量 追加',
  },
  {
    id: 'ip-widget',
    emoji: '🧩',
    title: '今日の表示・ウィジェット',
    subtitle: '一番左の画面＝「今日の表示」',
    points: [
      'ホーム画面の何もない所を長押し → 左上「編集」→「ウィジェットを追加」。',
      '天気やカレンダーを好きなサイズで配置できます。',
    ],
    keywords: '今日の表示 一番左 ホーム画面 ウィジェット 置き方 iPhone スワイプ',
  },
  {
    id: 'ip-standby',
    emoji: '🕰️',
    title: 'スタンバイ中の画面（StandBy）',
    subtitle: '充電しながら横向きで置き時計に',
    points: [
      'ロック中に充電しながら横向きに立てると時計や写真が表示されます。',
      '「設定」→「スタンバイ」で調整可能。上下左右スワイプでデザイン変更！',
    ],
    keywords: 'スタンバイ 充電 横向き 時計 iPhone 画面 設定',
  },
  {
    id: 'ip-rakuten',
    emoji: '📞',
    title: '楽天Linkで折り返すコツ',
    subtitle: '標準「電話」から折り返すと有料に！',
    points: [
      '折り返すときはピンクの「Rakuten Link」アプリを開いて「通話」からかけ直す。',
      '標準履歴を見てしまった時は、番号を長押し→コピーして貼り付けるとスムーズ。',
    ],
    keywords: '楽天Link Rakuten Link 電話 折り返し 着信履歴 通話料 かける',
  },
  {
    id: 'ip-remote',
    emoji: '🌐',
    title: 'Antigravity Remote Control',
    subtitle: '別端末から遠隔操作するURLの渡し方',
    points: [
      '1. AntigravityでRemote Controlをオンにして接続用URLをコピー。',
      '2. LINE・メッセージ・AirDropでスマホ等へ送って開く（終わったらオフに）。',
    ],
    keywords: 'Antigravity Remote Control リモートコントロール URL 渡し方 共有 スマホ',
  },
  {
    id: 'ip-password',
    emoji: '🔐',
    title: 'パスワードの作り方・保存',
    subtitle: '覚えなくてOK！自動作成＆Mac/iPhoneで共有',
    points: [
      '1. Safari で新規登録するとき、パスワード欄をタップして出る「強力なパスワードを使用」を選ぶだけで安全に自動作成＆保存されます。',
      '2. 自分で決める場合は、英語（大文字・小文字）・数字・記号を混ぜて12文字以上に（誕生日や使い回しはNG）。',
      '3. 保存後は「パスワード」アプリ（鍵マーク）に入り、MacでもiPhoneでも Face ID / Touch ID で自動入力できます。',
    ],
    keywords: 'パスワード 作り方 作成 自動生成 強力なパスワード キーチェーン パスキー Face ID Touch ID Safari 保存',
  },
];

export const GUIDE_FAQS: GuideFaqItem[] = [
  {
    id: 'faq-freeze',
    question: 'アプリが固まって動かない！',
    answer:
      '⌘ + Option + esc を同時押しして「強制終了」画面を開き、固まったアプリを選んで終了します。データは壊れないので安心してください。',
    keywords: '固まった フリーズ 動かない 強制終了',
  },
  {
    id: 'faq-lost',
    question: '保存したファイルがどこに行ったか分からない！',
    answer:
      'まず ⌘ + Space を押してファイル名の一部を入力！見つからなければ Finder 左メニューの「最近使った項目」か「ダウンロード」を確認しましょう。',
    keywords: 'どこ 保存 分からない 消えた 探す ファイル',
  },
  {
    id: 'faq-undo',
    question: '間違えて消しちゃった！',
    answer:
      'すぐ ⌘ + Z で元に戻ります。ゴミ箱に入った場合は、右下のゴミ箱を開いて2本指タップ →「戻す」で元の場所に戻せます。',
    keywords: '消した 間違えた ゴミ箱 戻す 元に戻す',
  },
  {
    id: 'faq-window',
    question: '開いていた画面がどこかに行った！',
    answer:
      'トラックパッドを「3本指で上にスワイプ」（または F3 キー）で、開いている全画面が一覧表示されます。',
    keywords: '画面 消えた ウィンドウ 迷子 Mission Control',
  },
  {
    id: 'faq-sleep',
    question: '毎回シャットダウンした方がいい？',
    answer:
      'しなくて大丈夫！画面を閉じるだけで「スリープ」になり、次開いたら1秒で使えます。調子が悪いときだけ「🍎 → 再起動」を。',
    keywords: '電源 切れない シャットダウン スリープ',
  },
  {
    id: 'faq-password',
    question: 'パスワードを新しく作りたい・見返したい時は？',
    answer:
      'Mac・iPhone 標準の「パスワード」アプリ（鍵アイコン）を開いて「＋」を押すと、強力なパスワードを自動作成して保存できます。保存済みの確認やコピー、対応サイトでの「パスキー」登録もここからできます。',
    keywords: 'パスワード 作り方 作成 確認 忘れた パスキー 鍵 アプリ',
  },
  {
    id: 'faq-help',
    question: 'それでも解決しない・変な画面が出た！',
    answer:
      'そのまま何も押さずに、iPhoneで撮るか ⌘ + Shift + 4 でスクショを撮ってかずひろに送ってね！',
    keywords: '分からない 助けて かずひろ',
  },
];
