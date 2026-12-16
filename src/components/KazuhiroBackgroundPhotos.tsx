import { useEffect, useMemo, useState } from 'react';

const KAZUHIRO_BG_IMAGES = [
  '/kazuhiro-bg/bg-01.webp',
  '/kazuhiro-bg/bg-02.webp',
  '/kazuhiro-bg/bg-03.webp',
  '/kazuhiro-bg/bg-04.webp',
  '/kazuhiro-bg/bg-05.webp',
  '/kazuhiro-bg/bg-06.webp',
  '/kazuhiro-bg/bg-07.webp',
  '/kazuhiro-bg/bg-08.webp',
  '/kazuhiro-bg/bg-09.webp',
  '/kazuhiro-bg/bg-10.webp',
  '/kazuhiro-bg/bg-11.webp',
  '/kazuhiro-bg/bg-12.webp',
  '/kazuhiro-bg/bg-13.webp',
  '/kazuhiro-bg/bg-14.webp',
  '/kazuhiro-bg/bg-15.webp',
  '/kazuhiro-bg/bg-16.webp',
  '/kazuhiro-bg/bg-17.webp',
];

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SLIDE_INTERVAL_MS = 4500;

export function KazuhiroBackgroundPhotos() {
  const playlist = useMemo(() => shuffle(KAZUHIRO_BG_IMAGES), []);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % playlist.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [playlist.length]);

  const nextIndex = (index + 1) % playlist.length;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden"
    >
      <div className="relative mx-auto h-full w-full max-w-[350px]">
        {playlist.map((src, i) => {
          const isCurrent = i === index;
          const isNext = i === nextIndex;
          if (!isCurrent && !isNext) return null;
          return (
            <img
              key={src}
              src={src}
              alt=""
              draggable={false}
              className={`absolute inset-0 h-full w-full select-none object-cover object-center transition-opacity duration-[1400ms] ease-in-out ${
                isCurrent ? 'opacity-[0.14]' : 'opacity-0'
              }`}
              style={{
                maskImage:
                  'radial-gradient(ellipse 90% 80% at 50% 45%, rgba(0,0,0,1) 35%, rgba(0,0,0,0.25) 78%, rgba(0,0,0,0) 100%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 90% 80% at 50% 45%, rgba(0,0,0,1) 35%, rgba(0,0,0,0.25) 78%, rgba(0,0,0,0) 100%)',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
