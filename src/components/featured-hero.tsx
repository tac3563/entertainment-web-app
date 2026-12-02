"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { InlinePending } from "@/components/link-pending";
import { TmdbImage } from "@/components/tmdb-image";
import { ShareButton } from "@/components/share-button";
import { TrailerButton } from "@/components/trailer-button";
import { WatchlistButton } from "@/components/watchlist-button";
import { kindLabel, titleHref, type MediaItem, type Trailer } from "@/types/media";

type FeaturedHeroProps = {
  items: MediaItem[];
  /** One per item, in the same order. Null when a title has no trailer. */
  trailers: (Trailer | null)[];
};

export function FeaturedHero({ items, trailers }: FeaturedHeroProps) {
  const [activeKey, setActiveKey] = useState(items[0]?.key);
  const pageLoaded = usePageLoaded();
  const activeIndex = Math.max(0, items.findIndex((item) => item.key === activeKey));
  const featured = items[activeIndex];
  if (!featured) return null;
  const trailer = trailers[activeIndex];

  const meta = [featured.year, kindLabel(featured.kind), featured.genre].filter(Boolean);

  return (
    <section aria-label="Featured" className="flex flex-wrap gap-4">
      <div className="relative flex min-h-[min(540px,85vh)] min-w-0 flex-[999_1_640px] items-end overflow-hidden rounded-panel bg-raised">
        {/* Every backdrop stays mounted so switching crossfades instead of flashing. */}
        {items.map((item, i) => (
          <div
            key={item.key}
            aria-hidden
            className={`absolute inset-0 transition-opacity duration-700 ease-out-expo ${i === activeIndex ? "opacity-100" : "opacity-0"}`}
          >
            {/* The hidden slides wait for the page to load, so they don't compete with the first. */}
            {(i === activeIndex || pageLoaded) && (
              <TmdbImage path={item.backdropPath} alt="" sizes="(min-width: 1024px) 75vw, 100vw" priority={i === 0} optimise />
            )}
          </div>
        ))}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(90deg,rgb(10_12_18/0.92)_0%,rgb(10_12_18/0.55)_45%,rgb(10_12_18/0)_75%),linear-gradient(0deg,rgb(10_12_18/0.85)_0%,rgb(10_12_18/0)_50%)]"
        />

        <div key={featured.key} className="relative flex max-w-[640px] animate-rise flex-col gap-4.5 p-hero">
          <p className="font-mono text-xs tracking-label text-accent uppercase">
            Trending #{activeIndex + 1} this week
          </p>
          <h2 className="font-display text-display-xl leading-display font-extrabold tracking-display text-balance">
            {featured.title}
          </h2>
          <p className="flex flex-wrap gap-x-3.5 gap-y-1.5 font-mono text-meta text-fg-soft">
            {meta.map((part) => (
              <span key={part}>{part}</span>
            ))}
            {featured.rating && <span>★ {featured.rating}</span>}
          </p>
          {featured.overview && (
            <p className="line-clamp-3 max-w-[52ch] text-base text-fg-soft">{featured.overview}</p>
          )}
          <div className="flex flex-wrap gap-3 pt-1.5">
            {trailer && <TrailerButton trailer={trailer} title={featured.title} />}
            <WatchlistButton item={featured} variant="pill" />
            <Link
              href={titleHref(featured)}
              transitionTypes={["page"]}
              className="flex min-h-12 items-center gap-2 rounded-full px-4 font-medium text-fg-soft transition-colors hover:text-fg"
            >
              Where to watch <span aria-hidden>→</span>
              <InlinePending />
            </Link>
            <ShareButton
              title={featured.year ? `${featured.title} (${featured.year})` : featured.title}
              path={titleHref(featured)}
            />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2">
        <p className="mx-1 mt-1 mb-1 font-mono text-xs tracking-label text-muted uppercase">Up next</p>
        <div className="flex flex-col gap-2">
          {items.map((item, i) => {
            const active = i === activeIndex;
            const meta = [item.year, kindLabel(item.kind), item.genre].filter(Boolean).join(" · ");
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveKey(item.key)}
                aria-pressed={active}
                title={item.title}
                className={`group/next relative flex cursor-pointer items-center gap-3.5 overflow-hidden rounded-row border p-2 pr-3.5 text-left transition-[background-color,border-color,opacity] duration-500 ease-out-expo ${
                  active
                    ? "border-line-strong bg-raised opacity-100"
                    : "border-transparent opacity-80 hover:bg-raised/50 hover:opacity-100"
                }`}
              >
                <span
                  aria-hidden
                  className={`absolute top-1/2 left-0 h-10 w-[3px] -translate-y-1/2 rounded-r-full bg-accent transition-[opacity,transform] duration-500 ease-out-expo ${
                    active ? "scale-y-100 opacity-100" : "scale-y-50 opacity-0"
                  }`}
                />
                {/* Close to half the item's width, so the image carries it rather than the text. */}
                <span className="relative aspect-card w-32 flex-none overflow-hidden rounded-xl bg-surface">
                  <TmdbImage
                    path={item.backdropPath}
                    alt=""
                    sizes="128px"
                    className="transition-transform duration-700 ease-out-expo group-hover/next:scale-105"
                  />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="line-clamp-2 leading-snug font-semibold">{item.title}</span>
                  <span className="truncate font-mono text-xs text-muted">{meta}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** True once the window's load event has fired. False on the server and during hydration. */
function usePageLoaded() {
  return useSyncExternalStore(subscribeToLoad, () => document.readyState === "complete", () => false);
}

function subscribeToLoad(onChange: () => void) {
  window.addEventListener("load", onChange);
  return () => window.removeEventListener("load", onChange);
}
