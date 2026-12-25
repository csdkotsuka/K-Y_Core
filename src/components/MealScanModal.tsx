import { useEffect, useRef, useState } from 'react';
import { Camera, Clock, ImagePlus, Loader2, MapPin, Sparkles, Trash2 } from 'lucide-react';
import { FloatingModal } from './FloatingModal';
import { compressImageToJpeg } from '../lib/albumService';
import {
  extractExifMetadata,
  type ExifDateInfo,
  type ExifGpsInfo,
} from '../lib/exifDate';
import {
  analyzeMealWithAi,
  blobToBase64,
  resolvePlaceFromGps,
} from '../lib/mealApi';
import {
  MEAL_PERSON_LABELS,
  MEAL_TYPE_LABELS,
  type MealFoodItem,
  type MealLogRecord,
  type MealPerson,
  type MealType,
} from '../types/meal';

interface MealScanModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  defaultPerson: MealPerson;
  currentUid: string;
  editingRecord: MealLogRecord | null;
  onSave: (record: MealLogRecord, photoBlob: Blob | null) => Promise<void>;
  onDelete?: (record: MealLogRecord) => Promise<void>;
}

function guessMealTypeByHour(hourOverride?: number): MealType {
  const hour =
    typeof hourOverride === 'number'
      ? hourOverride
      : Number(
          new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Tokyo',
            hour: '2-digit',
            hour12: false,
          }).format(new Date())
        );
  if (hour >= 4 && hour < 10) return 'breakfast';
  if (hour >= 10 && hour < 15) return 'lunch';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'snack';
}

export function MealScanModal({
  open,
  onClose,
  defaultDate,
  defaultPerson,
  currentUid,
  editingRecord,
  onSave,
  onDelete,
}: MealScanModalProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);

  const [date, setDate] = useState(defaultDate);
  const [person, setPerson] = useState<MealPerson>(defaultPerson);
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [title, setTitle] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fiber, setFiber] = useState('');
  const [salt, setSalt] = useState('');
  const [items, setItems] = useState<MealFoodItem[]>([]);
  const [aiComment, setAiComment] = useState('');
  const [aiConfidence, setAiConfidence] = useState<number | undefined>(undefined);
  const [hint, setHint] = useState('');
  const [memo, setMemo] = useState('');

  const [placeName, setPlaceName] = useState('');
  const [placeCandidates, setPlaceCandidates] = useState<string[]>([]);
  const [placeAddress, setPlaceAddress] = useState('');
  const [location, setLocation] = useState<ExifGpsInfo | null>(null);
  const [resolvingPlace, setResolvingPlace] = useState(false);

  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [exifDateInfo, setExifDateInfo] = useState<ExifDateInfo | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAnalyzing(false);
    setSaving(false);
    setResolvingPlace(false);
    setHint('');
    setPhotoBlob(null);
    setExifDateInfo(null);
    setPlaceCandidates([]);
    setPlaceAddress('');

    if (editingRecord) {
      setDate(editingRecord.date);
      setPerson(editingRecord.person);
      setMealType(editingRecord.mealType);
      setTitle(editingRecord.title);
      setCalories(String(editingRecord.calories));
      setProtein(String(editingRecord.protein));
      setFat(String(editingRecord.fat));
      setCarbs(String(editingRecord.carbs));
      setFiber(editingRecord.fiber != null ? String(editingRecord.fiber) : '');
      setSalt(editingRecord.salt != null ? String(editingRecord.salt) : '');
      setItems(editingRecord.items || []);
      setAiComment(editingRecord.aiComment || '');
      setAiConfidence(editingRecord.aiConfidence);
      setMemo(editingRecord.memo || '');
      setPlaceName(editingRecord.placeName || '');
      setLocation(editingRecord.location || null);
      setPhotoPreviewUrl(editingRecord.photoUrl || null);
    } else {
      setDate(defaultDate);
      setPerson(defaultPerson);
      setMealType(guessMealTypeByHour());
      setTitle('');
      setCalories('');
      setProtein('');
      setFat('');
      setCarbs('');
      setFiber('');
      setSalt('');
      setItems([]);
      setAiComment('');
      setAiConfidence(undefined);
      setMemo('');
      setPlaceName('');
      setLocation(null);
      setPhotoPreviewUrl(null);
    }
  }, [open, editingRecord, defaultDate, defaultPerson]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl && photoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const lookupPlace = async (gps: ExifGpsInfo) => {
    setResolvingPlace(true);
    try {
      const res = await resolvePlaceFromGps({ lat: gps.lat, lng: gps.lng });
      setPlaceAddress(res.address || '');
      setPlaceCandidates(res.candidates || []);
      if (res.suggestedName) {
        setPlaceName((prev) => prev || res.suggestedName);
      }
    } catch {
      // 逆ジオコーディング失敗時は手入力で継続
    } finally {
      setResolvingPlace(false);
    }
  };

  const handleSelectPhoto = async (file: File | null) => {
    if (!file) return;
    setError(null);
    try {
      // 圧縮前に元ファイルから EXIF（撮影日時・GPS位置情報）を読み取る
      const { dateInfo, gps } = await extractExifMetadata(file);
      if (dateInfo) {
        setExifDateInfo(dateInfo);
        setDate(dateInfo.date);
        if (!editingRecord) {
          setMealType(guessMealTypeByHour(dateInfo.hour));
        }
      } else {
        setExifDateInfo(null);
      }

      if (gps) {
        setLocation(gps);
        setPlaceCandidates([]);
        setPlaceAddress('');
        void lookupPlace(gps);
      }

      const compressed = await compressImageToJpeg(file, 1280, 0.8);
      if (photoPreviewUrl && photoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
      setPhotoBlob(compressed);
      setPhotoPreviewUrl(URL.createObjectURL(compressed));
      await runAnalysis(compressed, Boolean(dateInfo));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '画像の読み込みに失敗しました。'
      );
    }
  };

  const runAnalysis = async (
    targetBlob?: Blob | null,
    preserveMealType = Boolean(exifDateInfo)
  ) => {
    const blob = targetBlob ?? photoBlob;
    if (!blob) {
      setError('先に食事の写真を選択または撮影してください。');
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const { base64, mimeType } = await blobToBase64(blob);
      const res = await analyzeMealWithAi({
        imageBase64: base64,
        mimeType,
        hint: hint.trim() || undefined,
      });
      setTitle(res.title);
      if (!editingRecord && !preserveMealType) {
        setMealType(res.mealTypeSuggestion);
      }
      setCalories(String(res.calories));
      setProtein(String(res.protein));
      setFat(String(res.fat));
      setCarbs(String(res.carbs));
      setFiber(String(res.fiber));
      setSalt(String(res.salt));
      setItems(res.items || []);
      setAiComment(res.aiComment || '');
      setAiConfidence(res.confidence);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI分析に失敗しました。');
    } finally {
      setAnalyzing(false);
    }
  };

  const parseNum = (val: string, decimals = 1) => {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return 0;
    const f = 10 ** decimals;
    return Math.round(n * f) / f;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('食事のタイトルを入力するか、写真からAI分析してください。');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const now = Date.now();
      const record: MealLogRecord = {
        id: editingRecord?.id || `meal_${now}_${Math.random().toString(36).slice(2, 8)}`,
        date,
        person,
        mealType,
        title: title.trim(),
        calories: Math.round(parseNum(calories, 0)),
        protein: parseNum(protein, 1),
        fat: parseNum(fat, 1),
        carbs: parseNum(carbs, 1),
        fiber: fiber !== '' ? parseNum(fiber, 1) : undefined,
        salt: salt !== '' ? parseNum(salt, 1) : undefined,
        items,
        photoUrl: editingRecord?.photoUrl,
        photoPath: editingRecord?.photoPath,
        placeName: placeName.trim() || undefined,
        location: location || undefined,
        aiComment: aiComment.trim() || undefined,
        aiConfidence,
        memo: memo.trim() || undefined,
        createdBy: editingRecord?.createdBy || currentUid || person,
        createdAt: editingRecord?.createdAt || now,
        updatedAt: now,
      };
      await onSave(record, photoBlob);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存に失敗しました。');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!editingRecord || !onDelete) return;
    if (!window.confirm('この食事ログを削除しますか？')) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(editingRecord);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '削除に失敗しました。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FloatingModal
      open={open}
      onClose={onClose}
      title={editingRecord ? '食事ログを編集' : '写真で食事を記録'}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="w-full min-w-0 space-y-4 overflow-x-hidden">
        {/* 写真撮影・選択 */}
        <div className="space-y-3">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              void handleSelectPhoto(e.target.files?.[0] || null);
              e.target.value = '';
            }}
          />
          <input
            ref={albumInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleSelectPhoto(e.target.files?.[0] || null);
              e.target.value = '';
            }}
          />

          {photoPreviewUrl && (
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100">
              <img
                src={photoPreviewUrl}
                alt="食事写真"
                className="max-h-56 w-full object-cover"
              />
              {analyzing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/75 backdrop-blur-xs">
                  <Loader2 className="h-7 w-7 animate-spin text-sky-600" />
                  <span className="text-base font-extrabold text-slate-900">
                    Gemini AIで栄養を計算中…
                  </span>
                </div>
              )}
            </div>
          )}

          {exifDateInfo && (
            <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-3.5 py-2.5 text-sm font-bold text-emerald-800">
              <Clock className="h-4 w-4 shrink-0" />
              <span>
                撮影日時（EXIF）を反映：{exifDateInfo.date} {exifDateInfo.time}
              </span>
            </div>
          )}

          {location && (
            <div className="flex items-center gap-2 rounded-2xl bg-sky-500/10 px-3.5 py-2.5 text-sm font-bold text-sky-800">
              <MapPin className="h-4 w-4 shrink-0" />
              <span className="min-w-0 truncate">
                {resolvingPlace
                  ? '周辺のお店・場所を検索中…'
                  : placeAddress
                    ? `撮影場所（EXIF）：${placeAddress}`
                    : `撮影座標（EXIF）：${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={analyzing || saving}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-sky-600 px-3 text-base font-extrabold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-50"
            >
              <Camera className="h-5 w-5" />
              カメラで撮る
            </button>
            <button
              type="button"
              onClick={() => albumInputRef.current?.click()}
              disabled={analyzing || saving}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-base font-extrabold text-slate-800 transition active:scale-[0.98] disabled:opacity-50"
            >
              <ImagePlus className="h-5 w-5" />
              写真を選ぶ
            </button>
          </div>

          {photoBlob && (
            <div className="flex gap-2">
              <input
                type="text"
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                placeholder="補足（例：ごはん少なめ、半分こ）"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void runAnalysis()}
                disabled={analyzing || saving}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white active:scale-95 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                再分析
              </button>
            </div>
          )}
        </div>

        {/* AIアドバイス */}
        {aiComment && (
          <div className="rounded-2xl bg-sky-500/10 p-3.5 text-sm font-bold text-sky-900">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-700">
              <Sparkles className="h-4 w-4" />
              AIコメント
              {aiConfidence != null && (
                <span className="ml-auto text-sky-600">
                  信頼度 {Math.round(aiConfidence * 100)}%
                </span>
              )}
            </div>
            <p className="mt-1 leading-relaxed">{aiComment}</p>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-700">
            {error}
          </div>
        )}

        {/* 誰の食事？ & 日付 */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="min-w-0">
            <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
              だれ
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-900/5 p-1">
              {(['kazuhiro', 'yu'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPerson(p)}
                  className={`min-w-0 truncate rounded-xl px-1 py-2.5 text-sm font-extrabold transition ${
                    person === p
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  {MEAL_PERSON_LABELS[p]}
                </button>
              ))}
            </div>
          </div>
          <div className="min-w-0">
            <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
              日付
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="box-border h-[48px] w-full min-w-0 max-w-full rounded-2xl border border-slate-200 bg-white px-2.5 text-base font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
              required
            />
          </div>
        </div>

        {/* 食事区分 */}
        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
            区分
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setMealType(type)}
                className={`rounded-xl py-2.5 text-sm font-extrabold transition ${
                  mealType === type
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-slate-900/5 text-slate-600'
                }`}
              >
                {MEAL_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </div>

        {/* タイトル */}
        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
            メニュー名
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例：唐揚げ定食、サラダチキン"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-lg font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
            required
          />
        </div>

        {/* 場所・お店名 */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-sm font-extrabold text-slate-600">
            <MapPin className="h-4 w-4 text-sky-600" />
            場所・お店（EXIFから自動提案／手入力可）
          </label>
          <input
            type="text"
            value={placeName}
            onChange={(e) => setPlaceName(e.target.value)}
            placeholder="例：自宅、スターバックス、ラーメン屋"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-base font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {placeCandidates.map((cand) => (
              <button
                key={cand}
                type="button"
                onClick={() => setPlaceName(cand)}
                className={`rounded-full px-3 py-1 text-xs font-extrabold transition active:scale-95 ${
                  placeName === cand
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-900/5 text-slate-700 hover:bg-slate-900/10'
                }`}
              >
                {cand}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPlaceName('自宅')}
              className={`rounded-full px-3 py-1 text-xs font-extrabold transition active:scale-95 ${
                placeName === '自宅'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900/5 text-slate-700 hover:bg-slate-900/10'
              }`}
            >
              自宅
            </button>
          </div>
        </div>

        {/* カロリー & PFC */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
              カロリー (kcal)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              placeholder="0"
              className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xl font-black text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-sky-700">
              たんぱく質 (g)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              placeholder="0"
              className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-lg font-extrabold text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-amber-700">
              脂質 (g)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              placeholder="0"
              className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-lg font-extrabold text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-emerald-700">
              炭水化物 (g)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              placeholder="0"
              className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-lg font-extrabold text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        {/* 食物繊維・塩分 */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
              食物繊維 (g)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              value={fiber}
              onChange={(e) => setFiber(e.target.value)}
              placeholder="任意"
              className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
              食塩相当量 (g)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              value={salt}
              onChange={(e) => setSalt(e.target.value)}
              placeholder="任意"
              className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        {/* 検出された食品リスト */}
        {items.length > 0 && (
          <div className="rounded-2xl bg-slate-900/[0.03] p-3.5">
            <div className="mb-2 text-xs font-extrabold text-slate-500">
              AIが検出した内訳
            </div>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0 truncate font-bold text-slate-800">
                    {item.name}
                    <span className="ml-1 font-medium text-slate-500">
                      ({item.amount})
                    </span>
                  </div>
                  <div className="shrink-0 font-extrabold text-slate-700">
                    {item.calories} kcal
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* メモ */}
        <div>
          <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
            メモ
          </label>
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="任意メモ（感想など）"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-base text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        {/* 保存・削除ボタン */}
        <div className="flex gap-2.5 pt-1">
          {editingRecord && onDelete && (
            <button
              type="button"
              onClick={() => void handleDeleteClick()}
              disabled={saving || analyzing}
              aria-label="削除"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 transition active:scale-95 disabled:opacity-50"
            >
              <Trash2 className="h-6 w-6" />
            </button>
          )}
          <button
            type="submit"
            disabled={saving || analyzing}
            className="flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl bg-sky-600 px-5 text-lg font-extrabold text-white shadow-md transition active:scale-[0.98] disabled:opacity-50"
          >
            {saving && <Loader2 className="h-5 w-5 animate-spin" />}
            {editingRecord ? '更新する' : 'ログを保存する'}
          </button>
        </div>
      </form>
    </FloatingModal>
  );
}
