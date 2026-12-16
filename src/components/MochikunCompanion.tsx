import { useEffect, useRef, useState } from 'react';
import type { AppModuleId } from '../types/accounting';

const MOCHIKUN_IMAGES = [
  '/mochikun/mochi-01.webp',
  '/mochikun/mochi-02.webp',
  '/mochikun/mochi-03.webp',
  '/mochikun/mochi-04.webp',
  '/mochikun/mochi-05.webp',
  '/mochikun/mochi-06.webp',
  '/mochikun/mochi-07.webp',
  '/mochikun/mochi-08.webp',
  '/mochikun/mochi-09.webp',
  '/mochikun/mochi-10.webp',
  '/mochikun/mochi-11.webp',
];

const REACTIONS = ['にゃ〜', '💕', '🐾', 'もち！', 'zzz…', 'すき♡', 'ゴロゴロ'];

const ANIM_CLASSES = [
  'animate-mochi-bob',
  'animate-mochi-squish',
  'animate-mochi-wiggle',
] as const;

interface MochiCat {
  id: number;
  src: string;
  x: number; // vw (4..82)
  y: number; // vh (12..80)
  size: number; // px (56..74)
  durationMs: number;
  animClass: string;
  animDelay: string;
  facingLeft: boolean;
  shapeClass: string;
  reaction: string | null;
  reactionKey: number;
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function createRandomCats(): MochiCat[] {
  const count = 3 + Math.floor(Math.random() * 3); // 3〜5匹をランダム表示
  const pickedImages = shuffle(MOCHIKUN_IMAGES).slice(0, count);
  const shapes = ['rounded-full', 'rounded-[26px]', 'rounded-3xl'];

  return pickedImages.map((src, idx) => ({
    id: idx,
    src,
    x: randomBetween(5, 78),
    y: randomBetween(13, 76),
    size: Math.round(randomBetween(56, 74)),
    durationMs: Math.round(randomBetween(3200, 5200)),
    animClass: ANIM_CLASSES[idx % ANIM_CLASSES.length],
    animDelay: `${(idx * 0.45).toFixed(2)}s`,
    facingLeft: Math.random() > 0.5,
    shapeClass: shapes[idx % shapes.length],
    reaction: null,
    reactionKey: 0,
  }));
}

interface MochikunCompanionProps {
  activeModule: AppModuleId;
}

export function MochikunCompanion({ activeModule }: MochikunCompanionProps) {
  const [cats, setCats] = useState<MochiCat[]>(() => createRandomCats());
  const timersRef = useRef<number[]>([]);

  // 画面（モジュール）を切り替えるたびに新しいもちくんたちをランダム配置
  useEffect(() => {
    setCats(createRandomCats());
  }, [activeModule]);

  // それぞれのねこが気ままに画面内を動き回る
  useEffect(() => {
    timersRef.current.forEach((t) => window.clearInterval(t));
    timersRef.current = [];

    const moveCat = (catIndex: number) => {
      setCats((prev) =>
        prev.map((cat, idx) => {
          if (idx !== catIndex) return cat;
          const nextX = randomBetween(4, 80);
          const nextY = randomBetween(12, 78);
          return {
            ...cat,
            x: nextX,
            y: nextY,
            facingLeft: nextX < cat.x,
            durationMs: Math.round(randomBetween(3400, 5600)),
          };
        })
      );
    };

    // 少しずつタイミングをずらしてお散歩スタート
    const startTimeouts = [0, 1, 2, 3, 4].map((idx) =>
      window.setTimeout(() => {
        moveCat(idx);
        const intervalId = window.setInterval(() => {
          moveCat(idx);
        }, 3800 + idx * 900);
        timersRef.current.push(intervalId);
      }, 400 + idx * 650)
    );

    return () => {
      startTimeouts.forEach((t) => window.clearTimeout(t));
      timersRef.current.forEach((t) => window.clearInterval(t));
      timersRef.current = [];
    };
  }, [activeModule]);

  const handleTapCat = (catId: number) => {
    const reaction = REACTIONS[Math.floor(Math.random() * REACTIONS.length)];
    setCats((prev) =>
      prev.map((cat) => {
        if (cat.id !== catId) return cat;
        const nextX = randomBetween(5, 78);
        const nextY = randomBetween(13, 76);
        return {
          ...cat,
          x: nextX,
          y: nextY,
          facingLeft: nextX < cat.x,
          durationMs: 1600,
          reaction,
          reactionKey: cat.reactionKey + 1,
        };
      })
    );
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden print:hidden"
    >
      {cats.map((cat) => (
        <div
          key={cat.id}
          style={{
            transform: `translate3d(${cat.x}vw, ${cat.y}vh, 0)`,
            transitionProperty: 'transform',
            transitionDuration: `${cat.durationMs}ms`,
            transitionTimingFunction: 'cubic-bezier(0.37, 0, 0.63, 1)',
          }}
          className="absolute left-0 top-0 will-change-transform"
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={() => handleTapCat(cat.id)}
            style={{
              width: cat.size,
              height: cat.size,
              animationDelay: cat.animDelay,
            }}
            className={`pointer-events-auto relative block select-none transition-transform active:scale-125 ${cat.animClass}`}
          >
            {/* 反応のふきだし */}
            {cat.reaction && (
              <span
                key={cat.reactionKey}
                className="animate-mochi-bubble pointer-events-none absolute -top-5 left-1/2 z-10 whitespace-nowrap rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-black text-pink-600 shadow-md ring-1 ring-pink-200/80"
              >
                {cat.reaction}
              </span>
            )}

            {/* もちくんステッカー本体 */}
            <span
              style={{
                transform: cat.facingLeft ? 'scaleX(-1)' : 'scaleX(1)',
              }}
              className={`block h-full w-full overflow-hidden border-[2.5px] border-white/95 bg-white/90 shadow-[0_8px_20px_-4px_rgba(15,23,42,0.22)] ring-1 ring-pink-200/60 transition-transform duration-500 ${cat.shapeClass}`}
            >
              <img
                src={cat.src}
                alt="もちくん"
                draggable={false}
                className="h-full w-full object-cover"
              />
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}
