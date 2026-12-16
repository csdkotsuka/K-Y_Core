import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  RotateCcw,
  Search,
  Target,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { PSPO_QUIZ_DATA, PSPO_QUIZ_GENRES } from '../lib/pspoQuizData';
import type { PspoQuizGenreKey, PspoQuizQuestion } from '../types/pspo';

type QuizMode = 'exam' | 'genres' | 'archive';

const OPTION_PREFIXES = ['A', 'B', 'C', 'D'];

function buildMockExamQuestions(): PspoQuizQuestion[] {
  const selected: PspoQuizQuestion[] = [];
  for (const genre of PSPO_QUIZ_GENRES) {
    const candidates = PSPO_QUIZ_DATA.filter((q) => q.genre === genre.key);
    if (candidates.length > 0) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      selected.push(pick);
    }
  }
  return selected.sort(() => Math.random() - 0.5);
}

/**
 * PSPO検定 対策クイズ画面（模擬検定10問 / ジャンル別攻略 / 100問完全問題集）
 */
export function PspoQuizView() {
  const [mode, setMode] = useState<QuizMode>('exam');
  const [questions, setQuestions] = useState<PspoQuizQuestion[]>(() =>
    buildMockExamQuestions()
  );
  const [quizTitle, setQuizTitle] = useState<string>('模擬検定（10問）');
  const [inGenreSession, setInGenreSession] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [archiveQuery, setArchiveQuery] = useState('');

  const startMockExam = () => {
    setMode('exam');
    setInGenreSession(false);
    setQuizTitle('模擬検定（10問）');
    setQuestions(buildMockExamQuestions());
    setCurrentIndex(0);
    setScore(0);
    setSelectedOption(null);
    setFinished(false);
  };

  const startGenreQuiz = (genreKey: PspoQuizGenreKey) => {
    const info = PSPO_QUIZ_GENRES.find((g) => g.key === genreKey);
    const list = PSPO_QUIZ_DATA.filter((q) => q.genre === genreKey);
    setInGenreSession(true);
    setQuizTitle(info ? `${info.icon} ${info.name}` : 'ジャンル別攻略');
    setQuestions(list);
    setCurrentIndex(0);
    setScore(0);
    setSelectedOption(null);
    setFinished(false);
  };

  const handleSelectMode = (nextMode: QuizMode) => {
    setMode(nextMode);
    if (nextMode === 'exam') {
      startMockExam();
    } else if (nextMode === 'genres') {
      setInGenreSession(false);
    }
  };

  const currentQuestion = questions[currentIndex];
  const isAnswered = selectedOption !== null;
  const isCorrect =
    currentQuestion && selectedOption !== null
      ? selectedOption === currentQuestion.answer
      : false;

  const handleAnswer = (index: number) => {
    if (isAnswered || !currentQuestion) return;
    setSelectedOption(index);
    if (index === currentQuestion.answer) {
      setScore((prev) => prev + 10);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      setFinished(true);
    }
  };

  const filteredArchive = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    if (!q) return PSPO_QUIZ_DATA;
    return PSPO_QUIZ_DATA.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q) ||
        item.genreName.toLowerCase().includes(q) ||
        item.options.some((opt) => opt.toLowerCase().includes(q))
    );
  }, [archiveQuery]);

  const maxScore = questions.length * 10;
  const evalRank = useMemo(() => {
    const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    if (pct === 100) {
      return {
        icon: '👑',
        title: '【満点】神レベル！PSPOマスター！',
        msg: '驚異の全問正解！愛媛県内全施設を知り尽くした本物のマニアです！本番のPSPO検定でも「1年分の会費無料」獲得間違いなし！',
      };
    }
    if (pct >= 80) {
      return {
        icon: '🥇',
        title: '【合格圏内】PSPOエキスパート！',
        msg: '素晴らしい正解率です！各店舗の特徴や設備をしっかり把握できています。間違えた問題を復習すれば満点合格を狙えます！',
      };
    }
    if (pct >= 60) {
      return {
        icon: '🥈',
        title: '【あと一歩】PSPOアドバイザー！',
        msg: '惜しい！日常で使う店舗の知識はバッチリです。ユニーク店舗やオフィス、県外店舗の知識を補強して再チャレンジしましょう！',
      };
    }
    return {
      icon: '🥉',
      title: '【勉強中】PSPOビギナー！',
      msg: 'まだまだ伸びしろがたくさんあります！「100問完全問題集」をチェックして、P・SPOの多彩な店舗を攻略しましょう！',
    };
  }, [score, maxScore]);

  const showQuestionRunner = mode === 'exam' || (mode === 'genres' && inGenreSession);

  return (
    <div className="space-y-4">
      {/* ヘッダー＆モード切替 */}
      <section className="liquid-glass rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700">
            <Trophy className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-black text-slate-900">PSPO検定 対策クイズ</h2>
            <p className="text-xs font-bold text-slate-500">
              目指せ全問正解！1年分会費無料を勝ち取ろう
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-900/5 p-1">
          <button
            type="button"
            onClick={() => handleSelectMode('exam')}
            className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-xs font-extrabold transition ${
              mode === 'exam'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>模擬検定</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode('genres')}
            className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-xs font-extrabold transition ${
              mode === 'genres'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Target className="h-3.5 w-3.5" />
            <span>ジャンル別</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode('archive')}
            className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-xs font-extrabold transition ${
              mode === 'archive'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>100問集</span>
          </button>
        </div>
      </section>

      {/* 模擬検定 / ジャンル別 解答ランナー */}
      {showQuestionRunner && (
        <section className="liquid-glass rounded-3xl p-5">
          {inGenreSession && (
            <button
              type="button"
              onClick={() => setInGenreSession(false)}
              className="mb-3 inline-flex items-center gap-1 rounded-full bg-slate-900/5 px-3 py-1.5 text-xs font-extrabold text-slate-700 transition active:scale-95"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>ジャンル一覧へ戻る</span>
            </button>
          )}

          {finished ? (
            <div className="py-2 text-center">
              <div className="text-5xl">{evalRank.icon}</div>
              <div className="mt-2 text-xs font-extrabold text-slate-500">{quizTitle}</div>
              <h3 className="mt-1 text-xl font-black text-slate-900">採点結果</h3>

              <div className="mt-4 inline-flex items-baseline gap-1.5 rounded-3xl bg-white/85 px-6 py-3 shadow-xs ring-1 ring-slate-200/80">
                <span className="text-4xl font-black text-slate-900">{score}</span>
                <span className="text-base font-extrabold text-slate-500">
                  / {maxScore}点
                </span>
              </div>

              <div className="mt-4 text-base font-black text-sky-900">{evalRank.title}</div>
              <p className="mt-2 text-sm font-semibold leading-relaxed text-slate-600">
                {evalRank.msg}
              </p>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={startMockExam}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3.5 text-sm font-extrabold text-white shadow-md transition active:scale-[0.99]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>別の問題で模擬検定に再挑戦 (10問)</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectMode('genres')}
                    className="rounded-2xl bg-white/80 px-3 py-3 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition active:scale-95"
                  >
                    🎯 ジャンル別攻略
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectMode('archive')}
                    className="rounded-2xl bg-white/80 px-3 py-3 text-xs font-extrabold text-slate-800 ring-1 ring-slate-200/80 transition active:scale-95"
                  >
                    📖 100問完全問題集
                  </button>
                </div>
              </div>
            </div>
          ) : currentQuestion ? (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-sky-500/15 px-3 py-1 text-xs font-extrabold text-sky-900">
                  {currentQuestion.genreName}
                </span>
                <span className="text-xs font-extrabold text-slate-500">
                  問題 {currentIndex + 1} / {questions.length}
                </span>
              </div>

              {/* 進捗バー */}
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-900/10">
                <div
                  className="h-full rounded-full bg-slate-900 transition-all duration-300"
                  style={{
                    width: `${((currentIndex + 1) / Math.max(1, questions.length)) * 100}%`,
                  }}
                />
              </div>

              <h3 className="mt-4 text-base font-black leading-relaxed text-slate-900">
                Q. {currentQuestion.question}
              </h3>

              <div className="mt-4 space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isRight = idx === currentQuestion.answer;
                  const isPicked = idx === selectedOption;
                  let btnStyle =
                    'bg-white/80 text-slate-900 ring-1 ring-slate-200/80 hover:bg-white';
                  let badgeStyle = 'bg-slate-900/10 text-slate-700';

                  if (isAnswered) {
                    if (isRight) {
                      btnStyle =
                        'bg-emerald-500/15 text-emerald-950 ring-2 ring-emerald-500';
                      badgeStyle = 'bg-emerald-600 text-white';
                    } else if (isPicked) {
                      btnStyle = 'bg-rose-500/15 text-rose-950 ring-2 ring-rose-500';
                      badgeStyle = 'bg-rose-600 text-white';
                    } else {
                      btnStyle = 'bg-white/50 text-slate-400 ring-1 ring-slate-200/50';
                      badgeStyle = 'bg-slate-200 text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleAnswer(idx)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-sm font-extrabold transition active:scale-[0.99] ${btnStyle}`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-black ${badgeStyle}`}
                      >
                        {OPTION_PREFIXES[idx] || idx + 1}
                      </span>
                      <span className="flex-1 leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div
                  className={`mt-4 rounded-2xl border p-4 ${
                    isCorrect
                      ? 'border-emerald-200 bg-emerald-50/90'
                      : 'border-rose-200 bg-rose-50/90'
                  }`}
                >
                  <div
                    className={`flex items-center gap-1.5 text-base font-black ${
                      isCorrect ? 'text-emerald-800' : 'text-rose-800'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="h-5 w-5" />
                        <span>正解！</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-5 w-5" />
                        <span>残念、不正解…</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs font-extrabold text-slate-800">
                    正解：{currentQuestion.options[currentQuestion.answer]}
                  </p>
                  <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-700">
                    {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="mt-3.5 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition active:scale-[0.99]"
                  >
                    <span>
                      {currentIndex + 1 === questions.length
                        ? '結果発表を見る 🏆'
                        : '次の問題へ'}
                    </span>
                    {currentIndex + 1 < questions.length && (
                      <ArrowRight className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}

      {/* ジャンル別攻略一覧 */}
      {mode === 'genres' && !inGenreSession && (
        <section className="space-y-2.5">
          <div className="px-1">
            <h3 className="text-sm font-black text-slate-800">
              🎯 ジャンル別 集中攻略（全10ジャンル）
            </h3>
            <p className="mt-0.5 text-xs font-bold text-slate-500">
              苦手な分野を選んで10問集中トレーニング！
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5">
            {PSPO_QUIZ_GENRES.map((g) => {
              const count = PSPO_QUIZ_DATA.filter((q) => q.genre === g.key).length;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => startGenreQuiz(g.key)}
                  className="liquid-glass flex w-full items-center justify-between gap-3 rounded-3xl p-4 text-left transition hover:bg-white/80 active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-black text-slate-900">
                      {g.icon} {g.name}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs font-semibold text-slate-500">
                      {g.desc}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="rounded-full bg-slate-900/5 px-2.5 py-1 text-[11px] font-extrabold text-slate-700">
                      全 {count} 問
                    </span>
                    <span className="text-xs font-extrabold text-sky-700">挑戦 →</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 100問完全問題集 */}
      {mode === 'archive' && (
        <section className="space-y-3">
          <div className="liquid-glass rounded-3xl p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = e.currentTarget.querySelector('input');
                input?.blur();
              }}
              className="relative"
            >
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={archiveQuery}
                onChange={(e) => setArchiveQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.currentTarget.blur();
                  }
                }}
                enterKeyHint="search"
                placeholder="キーワード検索（例: サウナ、登記、ブタ）"
                className="w-full rounded-2xl bg-white/85 py-3 pl-10 pr-10 text-sm font-bold text-slate-900 ring-1 ring-slate-200/80 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 [&::-webkit-search-cancel-button]:hidden"
              />
              {archiveQuery && (
                <button
                  type="button"
                  onClick={() => setArchiveQuery('')}
                  aria-label="検索をクリア"
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/10 text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>
            <div className="mt-2.5 text-xs font-extrabold text-slate-500">
              全 {filteredArchive.length} 問 表示中
            </div>
          </div>

          {filteredArchive.length === 0 ? (
            <div className="liquid-glass rounded-3xl p-8 text-center text-sm font-bold text-slate-500">
              該当する問題が見つかりませんでした。
            </div>
          ) : (
            <div className="space-y-3">
              {filteredArchive.map((q) => (
                <article key={q.id} className="liquid-glass rounded-3xl p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-900">
                      {q.genreName}
                    </span>
                    <span className="text-xs font-extrabold text-slate-400">Q{q.id}</span>
                  </div>
                  <h4 className="mt-2 text-sm font-black leading-snug text-slate-900">
                    {q.question}
                  </h4>
                  <div className="mt-2.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-extrabold text-emerald-900">
                    【正解】 {q.options[q.answer]}
                  </div>
                  <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-600">
                    💡 {q.explanation}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
