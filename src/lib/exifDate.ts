export interface ExifDateInfo {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  hour: number; // 0-23
}

/**
 * EXIF 日時文字列 ("YYYY:MM:DD HH:mm:ss") をパースして返す
 */
function parseExifDateString(raw: string): ExifDateInfo | null {
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(
    raw.trim().replace(/\0+$/g, '')
  );
  if (!m) return null;
  const [, yyyy, mm, dd, hh, min] = m;
  const year = Number(yyyy);
  const month = Number(mm);
  const day = Number(dd);
  const hour = Number(hh);
  const minute = Number(min);
  if (
    year < 1990 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return {
    date: `${yyyy}-${mm}-${dd}`,
    time: `${hh}:${min}`,
    hour,
  };
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  const end = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readIfdEntryValue(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean
): string | null {
  if (entryOffset + 12 > view.byteLength) return null;
  const type = view.getUint16(entryOffset + 2, littleEndian);
  const count = view.getUint32(entryOffset + 4, littleEndian);
  // ASCII type === 2
  if (type !== 2 || count < 10 || count > 64) return null;
  const valueOffset =
    count <= 4
      ? entryOffset + 8
      : tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  if (valueOffset < 0 || valueOffset + count > view.byteLength) return null;
  return readAscii(view, valueOffset, count);
}

function findDateInTiff(view: DataView, tiffStart: number): ExifDateInfo | null {
  if (tiffStart + 8 > view.byteLength) return null;
  const byteOrder = view.getUint16(tiffStart, false);
  let littleEndian: boolean;
  if (byteOrder === 0x4949) {
    littleEndian = true; // II
  } else if (byteOrder === 0x4d4d) {
    littleEndian = false; // MM
  } else {
    return null;
  }

  const magic = view.getUint16(tiffStart + 2, littleEndian);
  if (magic !== 0x002a) return null;

  const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + firstIfdOffset;
  if (ifd0Start + 2 > view.byteLength) return null;

  let dateTimeOriginal: string | null = null;
  let dateTimeDigitized: string | null = null;
  let dateTime: string | null = null;
  let exifIfdOffset: number | null = null;

  const ifd0Count = view.getUint16(ifd0Start, littleEndian);
  for (let i = 0; i < ifd0Count; i++) {
    const entryOffset = ifd0Start + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    if (tag === 0x8769) {
      exifIfdOffset = view.getUint32(entryOffset + 8, littleEndian);
    } else if (tag === 0x0132) {
      dateTime = readIfdEntryValue(view, tiffStart, entryOffset, littleEndian);
    }
  }

  if (exifIfdOffset !== null) {
    const exifStart = tiffStart + exifIfdOffset;
    if (exifStart + 2 <= view.byteLength) {
      const exifCount = view.getUint16(exifStart, littleEndian);
      for (let i = 0; i < exifCount; i++) {
        const entryOffset = exifStart + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) break;
        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag === 0x9003) {
          dateTimeOriginal = readIfdEntryValue(view, tiffStart, entryOffset, littleEndian);
        } else if (tag === 0x9004) {
          dateTimeDigitized = readIfdEntryValue(view, tiffStart, entryOffset, littleEndian);
        }
      }
    }
  }

  for (const candidate of [dateTimeOriginal, dateTimeDigitized, dateTime]) {
    if (!candidate) continue;
    const parsed = parseExifDateString(candidate);
    if (parsed) return parsed;
  }
  return null;
}

/**
 * JPEG 画像の EXIF 情報から撮影日時（DateTimeOriginal 等）を読み取る
 * 見つからない場合は null を返す
 */
export async function extractExifDate(file: Blob): Promise<ExifDateInfo | null> {
  try {
    // EXIF は通常ファイル先頭に格納されるため最大 256KB だけ読み込む
    const slice = file.slice(0, 262144);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
      return null; // JPEG 以外
    }

    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      // SOS (画像データ開始) または EOI に到達したら終了
      if (marker === 0xffda || marker === 0xffd9) break;
      // パディングバイト
      if (marker === 0xffff) {
        offset -= 1;
        continue;
      }

      const segmentLength = view.getUint16(offset, false);
      if (segmentLength < 2 || offset + segmentLength > view.byteLength) break;

      if (marker === 0xffe1 && segmentLength >= 8) {
        // APP1: "Exif\0\0" を確認
        const header = readAscii(view, offset + 2, 4);
        if (
          header === 'Exif' &&
          view.getUint8(offset + 6) === 0 &&
          view.getUint8(offset + 7) === 0
        ) {
          return findDateInTiff(view, offset + 8);
        }
      }

      offset += segmentLength;
    }
  } catch {
    return null;
  }
  return null;
}
