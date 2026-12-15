import type { ConsultingReelsState, ConsultingStudioState } from '../types/consulting';

export interface CycleMission {
  id: number;
  tag: string;
  title: string;
  mission: string;
}

export const CYCLE_MISSIONS: CycleMission[] = [
  {
    id: 0,
    tag: 'CYCLE 1',
    title: '現状打破・マインド',
    mission:
      '【2週間ミッション】『時間がない』と無意識に言った回数を数え、代わりに『1日10分だけやるなら何をする？』と自分に問いかける。',
  },
  {
    id: 1,
    tag: 'CYCLE 2',
    title: '強みの原石発掘',
    mission:
      '【2週間ミッション】日常で『ありがとう、助かった！』と言われた場面を3つメモする。新しい資格探しはいったん禁止！',
  },
  {
    id: 2,
    tag: 'CYCLE 3',
    title: '本音の言葉採集',
    mission:
      '【2週間ミッション】頭の中で想像するのをやめ、実際のお客様（美尻体操の参加者など）がこぼした『生の不安・本音』を一言一句メモする。',
  },
  {
    id: 3,
    tag: 'CYCLE 4',
    title: '未来で語る実践',
    mission:
      '【2週間ミッション】自分のサービスを『手段（体操）』ではなく『その先の未来（旅行・家族との時間）』で語り、相手の反応を観察する。',
  },
  {
    id: 4,
    tag: 'CYCLE 5',
    title: '導線ボトルネック修正',
    mission:
      '【2週間ミッション】25項目診断で『優先して見直し』と出た項目から、たった1つだけ修正アクションを実行する。',
  },
  {
    id: 5,
    tag: 'CYCLE 6',
    title: 'リール発信＆検証',
    mission:
      '【2週間ミッション】採用した3本を実際に投稿・会話で試す。完璧を目指さず、反応が良かった言葉を次の2週間に活かす。',
  },
];

export interface BizCheckDefinition {
  id: number;
  theme: string;
  title: string;
  criteria: string;
}

export const BIZ_ITEMS: BizCheckDefinition[] = [
  { id: 1, theme: '①ターゲット', title: '救いたい相手が一人に絞れている', criteria: '年齢や職業だけでなく、今どんな状況にいる人かを一文で説明できる' },
  { id: 2, theme: '①ターゲット', title: 'その人が今すぐ解決したい悩みがわかる', criteria: '本人が日常で使う言葉で、悩みを3つ以上書ける' },
  { id: 3, theme: '①ターゲット', title: '悩みが起きる具体的な場面がわかる', criteria: 'いつ・どこで・何を見て不安になるのかを描写できる' },
  { id: 4, theme: '①ターゲット', title: 'お金を払ってでも変えたい理由がわかる', criteria: '放置したときの損失や、叶えたい未来の優先度を説明できる' },
  { id: 5, theme: '①ターゲット', title: '『この人は私のことだ』と思う表現がある', criteria: 'プロフィールや投稿で使う具体的な呼びかけが決まっている' },
  { id: 6, theme: '②悩みと理想', title: '現在地と理想の未来が対になっている', criteria: 'BeforeとAfterを一文ずつ並べて説明できる' },
  { id: 7, theme: '②悩みと理想', title: '表面的な悩みの奥にある本音を理解している', criteria: '不安・焦り・恥ずかしさ・自信喪失などの感情まで言語化できる' },
  { id: 8, theme: '②悩みと理想', title: 'お客様が信じている思い込みがわかる', criteria: '行動を止めている『○○しないと無理』を3つ挙げられる' },
  { id: 9, theme: '②悩みと理想', title: '叶えたい未来が生活レベルで具体的', criteria: '売上や数字だけでなく、時間・気持ち・周囲との関係の変化も描ける' },
  { id: 10, theme: '②悩みと理想', title: '最初に約束する小さな変化が決まっている', criteria: 'いきなり大きな成果ではなく、最初の到達点を示せる' },
  { id: 11, theme: '③強み・選ばれる理由', title: '自分の経験が相手の悩みとつながっている', criteria: '過去の自分・支援経験・専門性のどれが役立つか説明できる' },
  { id: 12, theme: '③強み・選ばれる理由', title: '同業者との違いを一文で言える', criteria: '実績だけでなく、考え方・方法・対象・サポートの違いが明確' },
  { id: 13, theme: '③強み・選ばれる理由', title: '自分ならではの方法や順番がある', criteria: '成果につながるステップを3〜5段階で説明できる' },
  { id: 14, theme: '③強み・選ばれる理由', title: 'お客様が安心できる根拠がある', criteria: '事例・資格・経験・プロセス・人柄のうち複数を示せる' },
  { id: 15, theme: '③強み・選ばれる理由', title: '『なぜあなたから買うのか』に答えられる', criteria: '価格以外で選ばれる理由を、顧客目線の言葉で説明できる' },
  { id: 16, theme: '④商品設計', title: '商品が一つの大きな悩みを解決している', criteria: '誰の何をどこまで変える商品かが一文で伝わる' },
  { id: 17, theme: '④商品設計', title: '提供内容が理想の未来に直結している', criteria: '各カリキュラムやサポートに『なぜ必要か』を説明できる' },
  { id: 18, theme: '④商品設計', title: '価格・期間・サポート範囲が決まっている', criteria: '案内時に迷わず説明でき、含まれない範囲も明確' },
  { id: 19, theme: '④商品設計', title: '成果が出るための行動設計がある', criteria: '受講者がいつ・何を・どの順番で行うか示せる' },
  { id: 20, theme: '④商品設計', title: '個別相談で確認する項目が決まっている', criteria: '悩み・理想・現状・障害・意思を聞く流れがある' },
  { id: 21, theme: '⑤アカウント設計', title: 'プロフィールで誰向けか3秒でわかる', criteria: '名前欄と自己紹介の冒頭だけで対象者を判断できる' },
  { id: 22, theme: '⑤アカウント設計', title: '発信テーマが3〜5本に絞られている', criteria: 'すべての商品につながり、ターゲットの悩みに沿っている' },
  { id: 23, theme: '⑤アカウント設計', title: '初めて来た人が見る順番を設計している', criteria: '固定投稿・ハイライト・プロフィールリンクの役割が分かれている' },
  { id: 24, theme: '⑤アカウント設計', title: '投稿ごとの目的が決まっている', criteria: '共感・教育・信頼・行動のどれを動かす投稿か説明できる' },
  { id: 25, theme: '⑤アカウント設計', title: '最終的に個別相談へつながる全体像がある', criteria: '投稿→プロフィール→LINE→個別相談の次の行動が途切れていない' },
];

export interface FlowCheckDefinition {
  id: number;
  stage: string;
  title: string;
  criteria: string;
}

export const FLOW_ITEMS: FlowCheckDefinition[] = [
  { id: 1, stage: '①投稿', title: '投稿テーマが悩みや理想に直結している', criteria: 'ターゲットが見た瞬間に『私のこと』と思える' },
  { id: 2, stage: '①投稿', title: '1投稿1メッセージになっている', criteria: '結局何を伝えたい投稿か、一文で答えられる' },
  { id: 3, stage: '①投稿', title: '冒頭で見る理由を作れている', criteria: '悩み・損失・意外性・具体的な変化のいずれかが最初にある' },
  { id: 4, stage: '①投稿', title: '投稿内容とCTAが自然につながっている', criteria: '内容を読んだ人が次に行動する理由を理解できる' },
  { id: 5, stage: '①投稿', title: '次の行動が具体的に書かれている', criteria: '『プロフィールへ』ではなく、何を受け取れるかまで明記している' },
  { id: 6, stage: '②プロフィール', title: '名前欄で対象とベネフィットがわかる', criteria: '検索キーワードと『どうなれるか』が入っている' },
  { id: 7, stage: '②プロフィール', title: '自己紹介の1行目で誰向けか伝わる', criteria: '対象者が3秒以内に自分向けだと判断できる' },
  { id: 8, stage: '②プロフィール', title: '選ばれる理由や根拠がある', criteria: '実績・経験・独自メソッド・価値観のどれかが示されている' },
  { id: 9, stage: '②プロフィール', title: '固定投稿とハイライトに役割がある', criteria: '自己紹介・ノウハウ・実績・商品・お客様の声が整理されている' },
  { id: 10, stage: '②プロフィール', title: 'プロフィールリンクの行き先が一つに絞られている', criteria: '初めて来た人が迷わずLINE登録ページへ進める' },
  { id: 11, stage: '③LINE登録', title: '登録する明確な理由がある', criteria: '今すぐ欲しい無料プレゼントや具体的なベネフィットがある' },
  { id: 12, stage: '③LINE登録', title: 'プレゼントが悩みを一つ解決している', criteria: '広すぎず、受け取った直後に一歩進める内容になっている' },
  { id: 13, stage: '③LINE登録', title: '投稿・プロフィール・登録先の訴求が一致している', criteria: 'クリック後に『思っていた内容と違う』が起きない' },
  { id: 14, stage: '③LINE登録', title: '登録方法が簡単', criteria: 'スマホで1〜2タップ、説明を読まなくても登録できる' },
  { id: 15, stage: '③LINE登録', title: 'リンクとプレゼント受取を実機で確認した', criteria: 'リンク切れ・受取漏れ・見づらさがなく、自分でテスト済み' },
  { id: 16, stage: '④LINE教育', title: '登録直後にプレゼントを受け取れる', criteria: '挨拶文の中で受取方法が迷わずわかる' },
  { id: 17, stage: '④LINE教育', title: '今後読むメリットを伝えている', criteria: '何を学べて、どんな未来に近づけるか予告している' },
  { id: 18, stage: '④LINE教育', title: '悩みの原因と解決の順番を教育している', criteria: 'ノウハウだけでなく、なぜ今まで変われなかったかまで説明している' },
  { id: 19, stage: '④LINE教育', title: '信頼できる根拠を届けている', criteria: '自分のストーリー・事例・お客様の声が自然に入っている' },
  { id: 20, stage: '④LINE教育', title: '個別相談が必要になる理由を作れている', criteria: '一人では判断しにくいことと、相談でわかることが明確' },
  { id: 21, stage: '⑤個別相談', title: '相談で得られるものが具体的', criteria: '誰に向けて、何を整理し、どう変わる時間か説明できる' },
  { id: 22, stage: '⑤個別相談', title: '申込み前の不安を減らしている', criteria: '料金の有無・時間・方法・売込みへの不安に先回りしている' },
  { id: 23, stage: '⑤個別相談', title: '申込みCTAと期限がわかりやすい', criteria: '申込みボタン・日程・締切・定員が一画面で確認できる' },
  { id: 24, stage: '⑤個別相談', title: 'フォーム入力と日程調整が簡単', criteria: '不要な質問がなく、スマホで短時間に完了できる' },
  { id: 25, stage: '⑤個別相談', title: '数字でボトルネックを追えている', criteria: 'プロフィールアクセス・リンククリック・LINE登録・相談申込みを記録している' },
];

export interface ReelTemplate {
  no: number;
  role: string;
  gen: (d: ConsultingReelsState) => string;
}

export const REEL_TEMPLATES: ReelTemplate[] = [
  { no: 1, role: '悩みの代弁', gen: (d) => (d.pain ? `『${d.target || 'あなた'}』が『${d.pain}』と感じる瞬間を、具体的な場面で代弁する` : '7項目を入力するとネタ案が表示されます') },
  { no: 2, role: '悩みの代弁', gen: (d) => (d.pain ? `『${d.pain}』で夜まで不安だった人へ、いちばん伝えたいこと` : '悩みを入力してください') },
  { no: 3, role: '共感・安心', gen: (d) => (d.pain ? `『${d.pain}』に悩むのは、あなたの努力不足ではない理由` : '悩みを入力してください') },
  { no: 4, role: '損失回避', gen: (d) => (d.pain ? `『${d.pain}』をこのまま放置すると起こりやすい3つのこと` : '悩みを入力してください') },
  { no: 5, role: '常識破壊', gen: (d) => (d.myth ? `多くの人が信じる『${d.myth}』は間違い。本当に必要なこと` : 'よくある思い込みを入力してください') },
  { no: 6, role: '常識破壊', gen: (d) => (d.pain ? `『${d.pain}』を解決したい人が、最初にやめるべきこと` : '悩みを入力してください') },
  { no: 7, role: '原因教育', gen: (d) => (d.pain ? `頑張っているのに『${d.pain}』が改善しない本当の原因` : '悩みを入力してください') },
  { no: 8, role: '比較', gen: (d) => (d.future ? `『${d.future}』に近づく人／遠ざかる人の決定的な違い` : '理想の未来を入力してください') },
  { no: 9, role: 'ノウハウ', gen: (d) => (d.pain && d.future ? `『${d.pain}』から『${d.future}』へ進む3ステップ` : '悩みと理想の未来を入力してください') },
  { no: 10, role: '行動促進', gen: (d) => (d.future ? `今日10分でできる、『${d.future}』への最初の一歩` : '理想の未来を入力してください') },
  { no: 11, role: 'ノウハウ', gen: (d) => (d.pain ? `『${d.pain}』で迷ったときに確認したい3つのチェックポイント` : '悩みを入力してください') },
  { no: 12, role: '順番教育', gen: (d) => (d.future ? `初心者が『${d.future}』を叶えるために整える順番` : '理想の未来を入力してください') },
  { no: 13, role: 'ストーリー', gen: (d) => (d.pain ? `私も『${d.pain}』だった頃、何をしても変わらなかった話` : '悩みを入力してください') },
  { no: 14, role: '信頼', gen: (d) => (d.exp ? `『${d.exp}』という経験からわかった、成果を分けるポイント` : '自分の経験・実績を入力してください') },
  { no: 15, role: '事例', gen: (d) => (d.pain && d.future ? `お客様が『${d.pain}』から『${d.future}』へ変わった転機` : '悩みと理想の未来を入力してください') },
  { no: 16, role: '価値観', gen: (d) => (d.product ? `私が『${d.product}』で絶対に大切にしていること` : '商品・サービスを入力してください') },
  { no: 17, role: '商品教育', gen: (d) => (d.pain ? `無料情報を集め続けても『${d.pain}』から抜けにくい理由` : '悩みを入力してください') },
  { no: 18, role: '商品理解', gen: (d) => (d.product ? `『${d.product}』が向いている人／向いていない人` : '商品・サービスを入力してください') },
  { no: 19, role: '導線', gen: (d) => (d.future && d.cta ? `『${d.future}』を目指す人へ。次の一歩は『${d.cta}』` : '理想の未来とCTAを入力してください') },
  { no: 20, role: 'よくある質問', gen: (d) => (d.product ? `『${d.product}』についてよく聞かれる3つの質問` : '商品・サービスを入力してください') },
];

export function createEmptyConsultingState(): ConsultingStudioState {
  return {
    coaching: {
      cycleIndex: 0,
      fieldCommitment: '',
      mindsetLevel: 'B',
      mindsetBlock: '',
      simGoal: 300000,
      simLowPrice: 1000,
      simHighPrice: 150000,
      logs: [],
    },
    product: {
      strengthPast: '',
      strengthNow: '',
      strengthOther: '',
      targetWho: '',
      painSurface: '',
      painDeep: '',
      targetSentence: '',
      before: '',
      after: '',
      benefit: '',
      frontProduct: '',
      backProduct: '',
      marketMyth: '',
      contrarian: '',
      whyYou: '',
    },
    bizCheck: {},
    flowCheck: {},
    reels: {
      target: '',
      product: '',
      pain: '',
      future: '',
      myth: '',
      exp: '',
      cta: '',
      items: {},
    },
    updatedAt: 0,
  };
}

export function createBijiriSampleState(): ConsultingStudioState {
  const s = createEmptyConsultingState();
  s.coaching = {
    cycleIndex: 2,
    fieldCommitment:
      '12月22日(火) 10:30〜 フォーデイズキッチンスタジオ松山『美尻・美姿勢 いきいき体操（先着15名・1,000円）』で、参加者お一人おひとりに『今日、本当は何が一番気がかりで来てくださったんですか？』と聞き、リアルな本音の言葉を3つメモする。',
    mindsetLevel: 'A',
    mindsetBlock:
      '『1,000円の体験教室だから単発で楽しんでもらえばいい』という思い込みを手放し、『一生自分の足で歩きたい』という未来に伴走する商品を設計する。',
    simGoal: 300000,
    simLowPrice: 1000,
    simHighPrice: 150000,
    logs: [
      {
        id: 'sample-log-2',
        date: '2026-12-14',
        type: 'お客様の生の言葉',
        text: '『運動が苦手でジムは3日で辞めた』『最近つまずきやすくなって、このまま歩けなくなったらどうしようと夜に不安になる』という声が一番刺さる本音。',
        createdAt: Date.now() - 86400000,
      },
      {
        id: 'sample-log-1',
        date: '2026-12-12',
        type: '思い込み打破',
        text: 'チラシの『姿勢改善・筋力アップ』は手段！お客様が本当に欲しいのは『いつまでも自分の足で歩けて、家族に心配をかけず旅行や買い物を楽しめる未来』。',
        createdAt: Date.now() - 86400000 * 3,
      },
    ],
  };
  s.product = {
    strengthPast:
      '理学療法士として病院・リハビリ現場で『歩けなくなってから苦労する方』を数多く診てきた経験。',
    strengthNow:
      '運動が苦手な方の体のクセを見抜き、キツい筋トレではなく『楽しく続く美尻・美姿勢体操』に落とし込めること。',
    strengthOther:
      '『先生の体操は無理がないのに体が軽くなる！』『運動嫌いの私でも続けられる』と感謝される。',
    targetWho:
      '松山市周辺に住む50〜70代女性。運動が苦手でジムは続かなかったが、最近お尻の筋力低下やつまずきやすさを感じ始めている。',
    painSurface: 'お尻が垂れてきた、姿勢が丸くなってきた、少し歩くとすぐ疲れる。',
    painDeep:
      'このまま自分の足で歩けなくなったらどうしよう…。家族に迷惑をかけたくない、外出が億劫になって老け込みたくない。',
    targetSentence:
      '私は【運動が苦手で将来の歩行に不安を感じ始めた50〜70代女性】の【歩けなくなる恐怖】を解決するために、【理学療法士としての体の見立てと楽しく続く美尻・美姿勢体操】を活かします。',
    before: '運動が続かず、姿勢の崩れや将来の歩行への漠然とした不安を抱えている。',
    after: '1日5分の美尻・美姿勢習慣が身につき、骨盤が立ってスッと楽に歩ける体になる。',
    benefit: '10年後も自分の足で旅行や買い物に行け、好きな服を着て家族と笑顔で過ごせる未来！',
    frontProduct: '美尻・美姿勢 いきいき体操 体験会（12/22 松山・1,000円・先着15名）',
    backProduct: '3ヶ月伴走！理学療法士と作る『一生歩ける』美姿勢習慣プログラム（150,000円）',
    marketMyth: '筋力をつけるにはジムに通ってキツい筋トレを頑張らないといけない。',
    contrarian:
      'キツい筋トレ一切不要！運動が苦手な50〜70代でも、理学療法士と1日5分の『美尻・美姿勢』で一生自分の足で歩ける体づくり。',
    whyYou:
      '体の構造とリハビリのプロである理学療法士（大塚和宏）が、痛みや不安に寄り添いながら安全に続けられる型を伴走するから。',
  };
  [1, 2, 6, 11, 14, 16].forEach((id) => {
    s.bizCheck[id] = { checked: true, answer: '言語化済み', nextAction: '' };
  });
  s.bizCheck[7] = {
    checked: false,
    answer: '『姿勢改善』止まりになりがち',
    nextAction: '12/22の会場で参加者の本音を3つ聞く',
  };
  s.bizCheck[18] = {
    checked: false,
    answer: '体験会の次の継続プラン詳細が未定',
    nextAction: '3ヶ月伴走プランの内容と案内タイミングを決める',
  };
  [1, 3, 23].forEach((id) => {
    s.flowCheck[id] = { checked: true, memo: '体験会の案内あり', action: '' };
  });
  s.flowCheck[11] = {
    checked: false,
    memo: 'LINE登録の無料特典が未設定',
    action: '『1日5分 美姿勢セルフチェック表』を特典にする',
  };
  s.reels = {
    target: '運動が苦手で将来の歩行に不安を感じる50〜70代女性',
    product: '理学療法士の美尻・美姿勢 いきいき体操',
    pain: 'このまま自分の足で歩けなくなるのではという不安',
    future: 'いつまでも自分の足で元気に旅行や買い物を楽しめる体',
    myth: '筋力をつけるにはキツい筋トレやジム通いが必要',
    exp: '理学療法士として数多くの体を診てきた経験',
    cta: 'プロフィールのLINEから『美姿勢チェック』と12/22体験会案内を受取る',
    items: {
      1: {
        adopted: true,
        posted: false,
        title: '階段でヒヤッとした50代女性へ',
        hook: '『最近つまずきやすい…』それ、筋力よりお尻の使い方が原因です',
        cta: '12/22体験会詳細はプロフから',
      },
      5: {
        adopted: true,
        posted: false,
        title: 'キツい筋トレが逆効果な理由',
        hook: '運動が苦手な人ほど、ジムの筋トレから始めてはいけません',
        cta: 'LINE登録で5分体操動画',
      },
      14: {
        adopted: true,
        posted: false,
        title: '理学療法士が『美尻』を推す理由',
        hook: '見た目だけじゃない！お尻を鍛えると10年後の歩き方が変わります',
        cta: '松山で12/22に体験会開催',
      },
    },
  };
  s.updatedAt = Date.now();
  return s;
}
