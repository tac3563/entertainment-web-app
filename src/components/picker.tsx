"use client";

import Link from "next/link";
import { useRef, useState } from "react";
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

/**
 * Picks one title at random from `pool`, skipping anything you've ever saved: the point is something
 * you haven't already lined up. Picking happens on a click, in the browser, where your history is.
 */
export function Picker({ pool, moodLabel }: PickerProps) {
  const { ready, everSaved } = useWatchlist();
  const [picked, setPicked] = useState<MediaItem | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const streaming = useMyStreaming(picked ? [picked.key] : []);
  const resultRef = useRef<HTMLDivElement>(null);

  const fresh = pool.filter((item) => !(item.key in everSaved));
  // Each "Pick again" moves on; once everything's been shown, start over.
  const unseen = fresh.filter((item) => !seen.includes(item.key));
  const candidates = unseen.length > 0 ? unseen : fresh;

  function pick() {
    const next = candidates[Math.floor(Math.random() * candidates.length)];
    if (!next) return;
    setPicked(next);
    setSeen((keys) => (unseen.length > 0 ? [...keys, next.key] : [next.key]));
    // Bring the pick into view once it's rendered.
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      resultRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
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
      {picked && (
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
            </div>
          </div>
        </article>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={pick}
          className="flex min-h-14 cursor-pointer items-center rounded-full bg-accent px-7 text-lg font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-[1.03] active:scale-95"
        >
          {picked ? "Pick again" : "Pick for me"}
        </button>
        <p className="text-muted">
          From {fresh.length} {fresh.length === 1 ? "title" : "titles"} you haven&apos;t saved before.
        </p>
      </div>
    </div>
  );
}
