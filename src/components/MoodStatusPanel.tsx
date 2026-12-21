import { useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import {
  MOOD_OPTIONS,
  formatMoodRelativeTime,
  getMoodImagePath,
  getMoodOption,
  isMoodEntryActive,
  type MoodId,
  type MoodStatusState,
} from '../lib/moodService';
import type { UserAvatarRole } from '../lib/userProfileService';

interface MoodStatusPanelProps {
  myRole: UserAvatarRole;
  moodStatus: MoodStatusState;
  saving?: boolean;
  onSelectMood: (moodId: MoodId) => void;
  onClearMood: () => void;
}

const ROLE_META: Record<UserAvatarRole, { name: string; avatar: string }> = {
  kazuhiro: { name: 'かずひろ', avatar: '/avatar-kazuhiro.png' },
  yu: { name: 'ゆう', avatar: '/avatar-yu.png' },
};

export function MoodStatusPanel({
  myRole,
  moodStatus,
  saving = false,
  onSelectMood,
  onClearMood,
}: MoodStatusPanelProps) {
  const [historyOpen, setHistoryOpen] = useState(false);

  const myEntry = moodStatus.current[myRole];
  const myActive = isMoodEntryActive(myEntry) ? myEntry : null;
  const partnerRole: UserAvatarRole = myRole === 'yu' ? 'kazuhiro' : 'yu';
  const partnerEntry = moodStatus.current[partnerRole];
  const partnerActive = isMoodEntryActive(partnerEntry) ? partnerEntry : null;

  return (
    <div className="space-y-3 rounded-2xl bg-slate-900/5 p-3.5">
      {/* ふたりの今の状態 */}
      <div className="grid grid-cols-2 gap-2">
        {([myRole, partnerRole] as const).map((role) => {
          const entry = role === myRole ? myActive : partnerActive;
          const option = entry ? getMoodOption(entry.moodId) : undefined;
          const meta = ROLE_META[role];
          const isMe = role === myRole;
          return (
            <div
              key={role}
              className={`flex items-center gap-2 rounded-2xl px-2.5 py-2 ${
                option ? `${option.bgClass} ring-1 ${option.ringClass}` : 'bg-white/75'
              }`}
            >
              <img
                src={entry ? getMoodImagePath(role, entry.moodId) : meta.avatar}
                alt={meta.name}
                className="h-11 w-11 shrink-0 rounded-full border border-white bg-white object-cover shadow-2xs"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-[10px] font-extrabold text-slate-500">
                  <span className="truncate">{meta.name}</span>
                  {isMe && <span className="shrink-0 text-slate-400">（自分）</span>}
                </div>
                {option && entry ? (
                  <div className={`truncate text-xs font-extrabold ${option.textClass}`}>
                    {option.label}
                  </div>
                ) : (
                  <div className="text-[11px] font-bold text-slate-400">まだ未入力</div>
                )}
                {entry && (
                  <div className="text-[10px] font-semibold text-slate-400">
                    {formatMoodRelativeTime(entry.updatedAt)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 自分の状態を登録（自分の顔イラストを並べて表示） */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-slate-700">
            今の気分・調子を選ぶ
          </div>
          {myActive && (
            <button
              type="button"
              disabled={saving}
              onClick={onClearMood}
              className="inline-flex items-center gap-0.5 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-extrabold text-slate-500 transition hover:text-slate-800 active:scale-95 disabled:opacity-50"
            >
              <X className="h-3 w-3" />
              解除
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {MOOD_OPTIONS.map((mood) => {
            const selected = myActive?.moodId === mood.id;
            return (
              <button
                key={mood.id}
                type="button"
                disabled={saving}
                onClick={() => onSelectMood(mood.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2 text-center transition active:scale-95 disabled:opacity-50 ${
                  selected
                    ? `${mood.bgClass} ${mood.textClass} ring-2 ${mood.ringClass} shadow-xs`
                    : 'bg-white/90 text-slate-700 hover:bg-white'
                }`}
              >
                <img
                  src={getMoodImagePath(myRole, mood.id)}
                  alt={mood.label}
                  className="h-14 w-14 rounded-full bg-white object-cover"
                />
                <span className="text-[11px] font-extrabold leading-tight">
                  {mood.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 直近の履歴（スクロールで過去分を表示・折りたたみ） */}
      {moodStatus.history.length > 0 && (
        <div className="border-t border-slate-200/70 pt-2">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className="flex w-full items-center justify-between text-[11px] font-extrabold text-slate-500 transition hover:text-slate-800"
          >
            <span>直近の履歴（{moodStatus.history.length}件）</span>
            {historyOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {historyOpen && (
            <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto overscroll-contain pr-1">
              {moodStatus.history.map((item, idx) => {
                const opt = getMoodOption(item.moodId);
                const meta = ROLE_META[item.role];
                if (!opt) return null;
                return (
                  <li
                    key={`${item.role}-${item.updatedAt}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/85 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={getMoodImagePath(item.role, item.moodId)}
                        alt={`${meta.name} ${opt.label}`}
                        className="h-8 w-8 shrink-0 rounded-full bg-white object-cover"
                      />
                      <span className="shrink-0 font-extrabold text-slate-700">
                        {meta.name}
                      </span>
                      <span className={`truncate font-bold ${opt.textClass}`}>
                        {opt.label}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                      {formatMoodRelativeTime(item.updatedAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
