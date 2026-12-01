"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TmdbImage } from "@/components/tmdb-image";
import { WatchlistButton } from "@/components/watchlist-button";
import { useMyStreaming } from "@/hooks/use-my-streaming";
import { useWatchlist } from "@/hooks/use-watchlist";
import { kindLabel, titleHref, type MediaItem } from "@/types/media";

type PickerProps = {
  /** Well-rated titles for the mood, streaming on your services. */
  pool: MediaItem[];
  /** e.g. "Something light". */
  moodLabel: string;
};

/** How the shuffle runs before a pick lands: a title every `SHUFFLE_STEP_MS`, `SHUFFLE_STEPS` times. */
const SHUFFLE_STEPS = 9;
const SHUFFLE_STEP_MS = 70;

/**
 * Picks one title at random from `pool`, skipping anything you've ever saved or said "Not for me" to:
 * the point is something you haven't already lined up. Picking happens on a click, in the browser,
 * where your history is. A short shuffle of titles plays first, unless you prefer reduced motion.
 */
export function Picker({ pool, moodLabel }: PickerProps) {
  const { ready, everSaved, hidden, watched, notForMe } = useWatchlist();
  const [picked, setPicked] = useState<MediaItem | null>(null);
  /** The title flashing past during the shuffle, or null when it's not shuffling. */
  const [flash, setFlash] = useState<string | null>(null);
  const shuffle = useRef<ReturnType<typeof setInterval> | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const streaming = useMyStreaming(picked ? [picked.key] : []);
  const resultRef = useRef<HTMLDivElement>(null);

  const fresh = pool.filter((item) => !(item.key in everSaved) && !(item.key in hidden) && !(item.key in watched));

  useEffect(() => () => {
    if (shuffle.current) clearInterval(shuffle.current);
  }, []);
  // Each "Pick again" moves on; once everything's been shown, start over.
  const unseen = fresh.filter((item) => !seen.includes(item.key));
  const candidates = unseen.length > 0 ? unseen : fresh;

  function reveal(next: MediaItem, reduce: boolean) {
    setFlash(null);
    setPicked(next);
    // Bring the pick into view once it's rendered.
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
  }

  function pick(from: MediaItem[] = candidates) {
    const next = from[Math.floor(Math.random() * from.length)];
    if (!next || shuffle.current) return;
    setSeen((keys) => (unseen.length > 0 ? [...keys, next.key] : [next.key]));

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return reveal(next, true);
    const flashOne = () => setFlash(pool[Math.floor(Math.random() * pool.length)].title);
    flashOne();
    let step = 0;
    shuffle.current = setInterval(() => {
      step += 1;
      if (step < SHUFFLE_STEPS) return flashOne();
      if (shuffle.current) clearInterval(shuffle.current);
      shuffle.current = null;
      reveal(next, false);
    }, SHUFFLE_STEP_MS);
  }

  function hideAndPickAgain(item: MediaItem) {
    notForMe(item.key);
    pick(candidates.filter((c) => c.key !== item.key));
  }

  if (!ready) return <div className="h-14 w-48 animate-pulse rounded-full bg-raised" aria-hidden />;

  if (fresh.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line-strong p-8 text-muted">
        You&apos;ve saved everything we found for &ldquo;{moodLabel}&rdquo;. Try another mood.
      </p>
    );
  }

  const services = picked ? (streaming?.titles[picked.key] ?? []) : [];
  const reason = [moodLabel, services[0] && `on ${services[0].name}`, picked?.rating && `rated ${picked.rating}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <div ref={resultRef} className="flex scroll-mt-6 flex-col gap-6">
      {flash && (
        <div
          aria-hidden
          className="grid aspect-[4/5] place-items-center rounded-[28px] border border-line bg-surface p-8 sm:aspect-[16/8]"
        >
          <p className="font-display text-center text-[clamp(28px,4vw,52px)] leading-none font-extrabold tracking-[-0.04em] text-muted">
            {flash}
          </p>
        </div>
      )}
      {picked && !flash && (
        <article
          key={picked.key}
          aria-labelledby="pick-title"
          aria-live="polite"
          className="relative flex aspect-[4/5] animate-rise items-end overflow-hidden rounded-[28px] bg-raised sm:aspect-[16/8]"
        >
          <TmdbImage path={picked.backdropPath} alt="" sizes="(min-width: 1360px) 1264px, 100vw" priority />
          <div
            aria-hidden
            className="absolute inset-0 bg-[linear-gradient(0deg,rgb(10_12_18/0.95)_0%,rgb(10_12_18/0.6)_45%,rgb(10_12_18/0)_80%)]"
          />
          <div className="relative flex max-w-[680px] flex-col gap-3.5 p-[clamp(20px,4vw,48px)]">
            <p className="font-mono text-xs tracking-[0.1em] text-accent uppercase">{reason}</p>
            <h2 id="pick-title" className="font-display text-[clamp(32px,5vw,64px)] leading-[0.95] font-extrabold tracking-[-0.045em] text-balance">
              {picked.title}
            </h2>
            <p className="font-mono text-[13px] text-fg-soft">
              {[picked.year, kindLabel(picked.kind), picked.genre].filter(Boolean).join(" · ")}
            </p>
            {picked.overview && <p className="line-clamp-3 max-w-[60ch] text-fg-soft">{picked.overview}</p>}
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href={titleHref(picked)}
                className="flex min-h-12 items-center rounded-full bg-fg px-5.5 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-[1.03] active:scale-95"
              >
                Trailer and where to watch
              </Link>
              <WatchlistButton item={picked} variant="pill" />
              <button
                type="button"
                onClick={() => hideAndPickAgain(picked)}
                className="flex min-h-12 cursor-pointer items-center rounded-full px-4 font-medium text-fg-soft transition-colors duration-300 hover:text-fg"
              >
                Not for me
              </button>
            </div>
          </div>
        </article>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => pick()}
          disabled={flash !== null}
          className="flex min-h-14 cursor-pointer items-center rounded-full bg-accent px-7 text-lg font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-[1.03] active:scale-95"
        >
          {flash ? "Picking…" : picked ? "Pick again" : "Pick for me"}
        </button>
        <p className="text-muted">
          From {fresh.length} {fresh.length === 1 ? "title" : "titles"} you haven&apos;t saved, watched or turned down.
        </p>
      </div>
    </div>
  );
}
