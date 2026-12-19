import type { InvoiceHonorific } from '../types/invoice';

export interface ParsedInvoiceText {
  recipientName?: string;
  recipientHonorific?: InvoiceHonorific;
  senderName?: string;
  senderPostalCode?: string;
  senderAddress?: string;
  senderTel?: string;
  senderEmail?: string;
  subject?: string;
  itemPersonName?: string;
  amount?: number;
  bankName?: string;
  branchName?: string;
  accountType?: '普通' | '当座';
  accountNumber?: string;
  accountHolder?: string;
}

function toHalfWidthAscii(str: string): string {
  return str
    .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ')
    .replace(/[ー―‐−]/g, '-');
}

function stripBulletAndLabel(line: string): string {
  return line
    .trim()
    .replace(/^[・•●○▪▫\-*※]+\s*/, '')
    .trim();
}

function stripKeyPrefix(line: string, keys: string[]): { matchedKey?: string; value: string } {
  for (const key of keys) {
    const re = new RegExp(`^${key}\\s*[:：]?\\s*(.*)$`);
    const m = line.match(re);
    if (m) {
      return { matchedKey: key, value: m[1].trim() };
    }
  }
  return { value: line };
}

function isPlaceholderLine(raw: string): boolean {
  const s = stripBulletAndLabel(raw);
  if (!s) return true;
  const placeholders = [
    '「氏名」または「会社名」',
    '氏名または会社名',
    '氏名、金額',
    '氏名,金額',
    '郵便番号、住所',
    '携帯番号',
    'メールアドレス(無くても🆗)',
    'メールアドレス（無くても🆗）',
    'メールアドレス',
    '銀行名',
    '支店名',
    '普通預金',
    '口座番号',
    '口座名義(カタカナ)',
    '口座名義（カタカナ）',
    '店名(支店名)：漢数字3文字',
    '店名（支店名）：漢数字3文字',
    'こちら⬇️',
    'こちら',
  ];
  if (placeholders.includes(s)) return true;
  if (
    s.startsWith('（例：') ||
    s.startsWith('(例：') ||
    s.includes('このフォーマットで提出してください') ||
    s.includes('不明な所は聞いてね') ||
    s.includes('請求書の必要事項') ||
    s === '(継続用)' ||
    s === '（継続用）' ||
    s === '(初回用)' ||
    s === '（初回用）' ||
    s.includes('ゆうちょ銀行に振込して欲しい方は')
  ) {
    return true;
  }
  return false;
}

export function inferHonorific(name: string): InvoiceHonorific {
  const trimmed = name.trim();
  if (trimmed.endsWith('御中')) return '御中';
  if (trimmed.endsWith('様')) return '様';
  if (
    /(株式会社|有限会社|合同会社|合名会社|合資会社|一般社団法人|一般財団法人|公益社団法人|NPO法人|特定非営利活動法人|医療法人|学校法人)/.test(
      trimmed
    )
  ) {
    return '御中';
  }
  return '様';
}

export function normalizePartyName(name: string): string {
  return name
    .trim()
    .replace(/[\s　]+(様|御中)$/, '')
    .trim();
}

export function parseInvoiceText(rawText: string): ParsedInvoiceText {
  const result: ParsedInvoiceText = {};
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');

  type Section = 'none' | 'recipient' | 'sender' | 'subject' | 'bank';
  let currentSection: Section = 'none';

  const sectionLines: Record<Exclude<Section, 'none'>, string[]> = {
    recipient: [],
    sender: [],
    subject: [],
    bank: [],
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // セクション見出しの検出
    const headerMatch = trimmed.match(/^【([^】]+)】\s*(.*)$/);
    if (headerMatch) {
      const label = headerMatch[1].trim();
      const rest = headerMatch[2].trim();

      if (label.includes('宛名')) {
        currentSection = 'recipient';
        if (rest && rest !== '請求先' && !isPlaceholderLine(rest)) {
          sectionLines.recipient.push(rest);
        }
        continue;
      }
      if (label.includes('請求者') || label.includes('請求元')) {
        currentSection = 'sender';
        if (rest && !isPlaceholderLine(rest)) {
          sectionLines.sender.push(rest);
        }
        continue;
      }
      if (label.includes('件名')) {
        currentSection = 'subject';
        if (rest && !isPlaceholderLine(rest)) {
          result.subject = rest;
        }
        continue;
      }
      if (label.includes('振込先')) {
        currentSection = 'bank';
        if (rest && !isPlaceholderLine(rest)) {
          sectionLines.bank.push(rest);
        }
        continue;
      }
    }

    if (isPlaceholderLine(trimmed)) continue;

    if (currentSection !== 'none') {
      sectionLines[currentSection].push(stripBulletAndLabel(trimmed));
    }
  }

  // 1. 宛名
  if (sectionLines.recipient.length > 0) {
    const rawRecipient = stripKeyPrefix(sectionLines.recipient[0], [
      '氏名または会社名',
      '会社名',
      '氏名',
      '宛名',
      '請求先',
    ]).value;
    if (rawRecipient) {
      result.recipientHonorific = inferHonorific(rawRecipient);
      result.recipientName = normalizePartyName(rawRecipient);
    }
  }

  // 2. 請求者
  for (const line of sectionLines.sender) {
    const hw = toHalfWidthAscii(line);

    // メールアドレス抽出
    const emailMatch = hw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch && !result.senderEmail) {
      result.senderEmail = emailMatch[0];
      const leftover = line.replace(emailMatch[0], '').replace(/メールアドレス[:：]?/, '').trim();
      if (!leftover) continue;
    }

    // 「なし」「無し」のみのメール行をスキップ
    if (/^(メール(アドレス)?[:：]?)?(なし|無し|不要)$/i.test(line)) {
      continue;
    }

    // 電話番号抽出
    const telCandidate = hw.replace(/^携帯(番号)?[:：]?\s*/, '').replace(/^TEL[:：]?\s*/i, '');
    const telMatch = telCandidate.match(/\b(0\d{1,4}-\d{1,4}-\d{3,4}|0\d{9,10})\b/);
    if (telMatch && !result.senderTel) {
      result.senderTel = telMatch[1];
      const leftover = telCandidate.replace(telMatch[0], '').replace(/[、,]/g, '').trim();
      if (!leftover) continue;
    }

    // 郵便番号 + 住所抽出
    const postalMatch = hw.match(/〒?\s*(\d{3})-?(\d{4})/);
    if (postalMatch) {
      result.senderPostalCode = `${postalMatch[1]}-${postalMatch[2]}`;
      // 元の文字列から郵便番号部分を除いて住所を取得
      const afterPostal = line
        .replace(/〒?\s*[0-9０-９]{3}[-ー―‐−]?[0-9０-９]{4}/, '')
        .replace(/^[、,\s]+/, '')
        .replace(/^(郵便番号|住所)[:：]?\s*/, '')
        .trim();
      if (afterPostal && !result.senderAddress) {
        result.senderAddress = afterPostal;
      }
      continue;
    }

    // 住所っぽい行（都道府県や市町村など）
    const addrCleaned = stripKeyPrefix(line, ['住所']).value;
    if (
      !result.senderAddress &&
      result.senderName &&
      /(都|道|府|県|市|区|町|村|丁目|番地|\d+-\d+)/.test(addrCleaned)
    ) {
      result.senderAddress = addrCleaned;
      continue;
    }

    // 氏名 / 会社名
    if (!result.senderName) {
      const nameVal = stripKeyPrefix(line, [
        '氏名または会社名',
        '会社名',
        '氏名',
        '名前',
      ]).value;
      if (nameVal) {
        result.senderName = normalizePartyName(nameVal);
      }
    } else if (!result.senderAddress) {
      result.senderAddress = addrCleaned;
    }
  }

  // 3. 件名・金額
  for (const line of sectionLines.subject) {
    const hw = toHalfWidthAscii(line);
    // 金額抽出（例: 30,000円 / 30000 / ¥15,000）
    const amountMatch = hw.match(/(?:¥|￥)?\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)\s*円?/);
    if (amountMatch) {
      const num = Number(amountMatch[1].replace(/,/g, ''));
      if (Number.isFinite(num) && num > 0) {
        result.amount = num;
      }
      // 同じ行から氏名を抽出（例: 山田太郎、30,000円）
      const beforeAmount = hw
        .slice(0, amountMatch.index)
        .replace(/^(氏名|金額)[:：]?\s*/, '')
        .replace(/[、,\s]+$/, '')
        .trim();
      if (beforeAmount && !result.itemPersonName) {
        // 元の全角表記をなるべく残すため元の line からも切り出しを試みる
        const sepIdx = line.search(/[、,]/);
        if (sepIdx > 0) {
          result.itemPersonName = line.slice(0, sepIdx).trim();
        } else {
          result.itemPersonName = beforeAmount;
        }
      }
    } else if (!result.itemPersonName) {
      const nameOnly = stripKeyPrefix(line, ['氏名', '名前']).value;
      if (nameOnly) result.itemPersonName = nameOnly;
    }
  }

  // 4. 振込先
  for (const line of sectionLines.bank) {
    const hw = toHalfWidthAscii(line);

    // 預金種別
    if (/当座/.test(line)) {
      result.accountType = '当座';
      const cleaned = line.replace(/当座預金|当座/g, '').trim();
      if (!cleaned) continue;
    } else if (/普通/.test(line) && !/口座/.test(line)) {
      result.accountType = '普通';
      const cleaned = line.replace(/普通預金|普通/g, '').trim();
      if (!cleaned) continue;
    }

    // 銀行名
    const bankPrefix = stripKeyPrefix(line, ['銀行名', '銀行']);
    if (bankPrefix.matchedKey || (!result.bankName && /銀行|信金|信用金庫|組合|農協|JA/i.test(line))) {
      result.bankName = bankPrefix.value;
      continue;
    }

    // 支店名（ゆうちょの「〇一八 店」等を含む）
    const branchPrefix = stripKeyPrefix(line, ['店名\\(支店名\\)', '店名（支店名）', '支店名', '店名', '支店']);
    if (
      branchPrefix.matchedKey ||
      (!result.branchName && /(支店|出張所|営業部|本店|店$)/.test(line))
    ) {
      result.branchName = branchPrefix.value;
      continue;
    }

    // 口座番号
    const acctNumPrefix = stripKeyPrefix(hw, ['口座番号', '番号']);
    const digitsOnly = acctNumPrefix.value.replace(/[^0-9]/g, '');
    if (
      (acctNumPrefix.matchedKey && digitsOnly) ||
      (!result.accountNumber && /^\d{4,10}$/.test(hw.replace(/[\s-]/g, '')))
    ) {
      result.accountNumber = digitsOnly || hw.replace(/[\s-]/g, '');
      continue;
    }

    // 口座名義
    const holderPrefix = stripKeyPrefix(line, [
      '口座名義\\(カタカナ\\)',
      '口座名義（カタカナ）',
      '口座名義',
      '名義',
    ]);
    if (holderPrefix.matchedKey && holderPrefix.value) {
      result.accountHolder = holderPrefix.value;
      continue;
    }
    if (!result.accountHolder && /^[ァ-ヶー・\s　a-zA-Z]+$/.test(line)) {
      result.accountHolder = line.trim();
      continue;
    }

    // フォールバック：銀行名がまだなら最初の行を銀行名に
    if (!result.bankName) {
      result.bankName = line;
    } else if (!result.branchName) {
      result.branchName = line;
    } else if (!result.accountHolder) {
      result.accountHolder = line;
    }
  }

  return result;
}
