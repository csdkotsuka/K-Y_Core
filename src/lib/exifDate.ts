export interface ExifDateInfo {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  hour: number; // 0-23
}

export interface ExifGpsInfo {
  lat: number;
  lng: number;
}

export interface ExifMetadata {
  dateInfo: ExifDateInfo | null;
  gps: ExifGpsInfo | null;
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

function readIfdAsciiValue(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean
): string | null {
  if (entryOffset + 12 > view.byteLength) return null;
  const type = view.getUint16(entryOffset + 2, littleEndian);
  const count = view.getUint32(entryOffset + 4, littleEndian);
  // ASCII type === 2
  if (type !== 2 || count < 1 || count > 64) return null;
  const valueOffset =
    count <= 4
      ? entryOffset + 8
      : tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  if (valueOffset < 0 || valueOffset + count > view.byteLength) return null;
  return readAscii(view, valueOffset, count);
}

function readGpsDms(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean
): number | null {
  if (entryOffset + 12 > view.byteLength) return null;
  const type = view.getUint16(entryOffset + 2, littleEndian);
  const count = view.getUint32(entryOffset + 4, littleEndian);
  // RATIONAL (unsigned) === 5, count === 3 (deg, min, sec)
  if (type !== 5 || count !== 3) return null;
  const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  if (valueOffset < 0 || valueOffset + 24 > view.byteLength) return null;

  const parts: number[] = [];
  for (let i = 0; i < 3; i++) {
    const num = view.getUint32(valueOffset + i * 8, littleEndian);
    const den = view.getUint32(valueOffset + i * 8 + 4, littleEndian);
    if (den === 0) return null;
    parts.push(num / den);
  }
  const decimal = parts[0] + parts[1] / 60 + parts[2] / 3600;
  return Number.isFinite(decimal) ? decimal : null;
}

function findMetadataInTiff(view: DataView, tiffStart: number): ExifMetadata {
  const empty: ExifMetadata = { dateInfo: null, gps: null };
  if (tiffStart + 8 > view.byteLength) return empty;
  const byteOrder = view.getUint16(tiffStart, false);
  let littleEndian: boolean;
  if (byteOrder === 0x4949) {
    littleEndian = true; // II
  } else if (byteOrder === 0x4d4d) {
    littleEndian = false; // MM
  } else {
    return empty;
  }

  const magic = view.getUint16(tiffStart + 2, littleEndian);
  if (magic !== 0x002a) return empty;

  const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + firstIfdOffset;
  if (ifd0Start + 2 > view.byteLength) return empty;

  let dateTimeOriginal: string | null = null;
  let dateTimeDigitized: string | null = null;
  let dateTime: string | null = null;
  let exifIfdOffset: number | null = null;
  let gpsIfdOffset: number | null = null;

  const ifd0Count = view.getUint16(ifd0Start, littleEndian);
  for (let i = 0; i < ifd0Count; i++) {
    const entryOffset = ifd0Start + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    if (tag === 0x8769) {
      exifIfdOffset = view.getUint32(entryOffset + 8, littleEndian);
    } else if (tag === 0x8825) {
      gpsIfdOffset = view.getUint32(entryOffset + 8, littleEndian);
    } else if (tag === 0x0132) {
      dateTime = readIfdAsciiValue(view, tiffStart, entryOffset, littleEndian);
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
          dateTimeOriginal = readIfdAsciiValue(view, tiffStart, entryOffset, littleEndian);
        } else if (tag === 0x9004) {
          dateTimeDigitized = readIfdAsciiValue(view, tiffStart, entryOffset, littleEndian);
        }
      }
    }
  }

  let dateInfo: ExifDateInfo | null = null;
  for (const candidate of [dateTimeOriginal, dateTimeDigitized, dateTime]) {
    if (!candidate) continue;
    const parsed = parseExifDateString(candidate);
    if (parsed) {
      dateInfo = parsed;
      break;
    }
  }

  let gps: ExifGpsInfo | null = null;
  if (gpsIfdOffset !== null) {
    const gpsStart = tiffStart + gpsIfdOffset;
    if (gpsStart + 2 <= view.byteLength) {
      let latRef: string | null = null;
      let lngRef: string | null = null;
      let latVal: number | null = null;
      let lngVal: number | null = null;

      const gpsCount = view.getUint16(gpsStart, littleEndian);
      for (let i = 0; i < gpsCount; i++) {
        const entryOffset = gpsStart + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) break;
        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag === 0x0001) {
          latRef = readIfdAsciiValue(view, tiffStart, entryOffset, littleEndian);
        } else if (tag === 0x0002) {
          latVal = readGpsDms(view, tiffStart, entryOffset, littleEndian);
        } else if (tag === 0x0003) {
          lngRef = readIfdAsciiValue(view, tiffStart, entryOffset, littleEndian);
        } else if (tag === 0x0004) {
          lngVal = readGpsDms(view, tiffStart, entryOffset, littleEndian);
        }
      }

      if (latVal !== null && lngVal !== null) {
        const lat = latRef?.trim().toUpperCase() === 'S' ? -latVal : latVal;
        const lng = lngRef?.trim().toUpperCase() === 'W' ? -lngVal : lngVal;
        if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && (lat !== 0 || lng !== 0)) {
          gps = {
            lat: Math.round(lat * 1_000_000) / 1_000_000,
            lng: Math.round(lng * 1_000_000) / 1_000_000,
          };
        }
      }
    }
  }

  return { dateInfo, gps };
}

/**
 * JPEG 画像の EXIF 情報から撮影日時と GPS 位置情報を読み取る
 */
export async function extractExifMetadata(file: Blob): Promise<ExifMetadata> {
  try {
    // EXIF は通常ファイル先頭に格納されるため最大 256KB だけ読み込む
    const slice = file.slice(0, 262144);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
      return { dateInfo: null, gps: null }; // JPEG 以外
    }

    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      if (marker === 0xffda || marker === 0xffd9) break;
      if (marker === 0xffff) {
        offset -= 1;
        continue;
      }

      const segmentLength = view.getUint16(offset, false);
      if (segmentLength < 2 || offset + segmentLength > view.byteLength) break;

      if (marker === 0xffe1 && segmentLength >= 8) {
        const header = readAscii(view, offset + 2, 4);
        if (
          header === 'Exif' &&
          view.getUint8(offset + 6) === 0 &&
          view.getUint8(offset + 7) === 0
        ) {
          return findMetadataInTiff(view, offset + 8);
        }
      }

      offset += segmentLength;
    }
  } catch {
    return { dateInfo: null, gps: null };
  }
  return { dateInfo: null, gps: null };
}

/**
 * 互換用：撮影日時のみを返す
 */
export async function extractExifDate(file: Blob): Promise<ExifDateInfo | null> {
  const meta = await extractExifMetadata(file);
  return meta.dateInfo;
}
