import type { ReactNode } from "react";
import { CardPending } from "@/components/link-pending";
import { MorphFrame } from "@/components/morph-frame";
import { TitleLink } from "@/components/title-link";
import { TmdbImage } from "@/components/tmdb-image";
import { WatchlistButton } from "@/components/watchlist-button";
import { kindLabel, titleHref, type MediaItem } from "@/types/media";

type MediaCardProps = {
  item: MediaItem;
  rank?: number;
  sizes: string;
  /** Shown over the image's bottom-left corner, e.g. "On Netflix". */
  badge?: ReactNode;
  /** The page's LCP image: fetched straight away, and through the optimiser, instead of lazily. */
  priority?: boolean;
};

// No directive: renders on the server for browse pages and on the client for the watchlist.
export function MediaCard({ item, rank, sizes, badge, priority }: MediaCardProps) {
  const meta = [item.year, kindLabel(item.kind), item.genre].filter(Boolean).join(" · ");

  return (
    <article className="group relative min-w-0 transition-transform duration-350 ease-out-expo hover:-translate-y-1">
      <MorphFrame itemKey={item.key} className="relative aspect-card overflow-hidden rounded-2xl bg-raised">
        <TmdbImage
          path={item.backdropPath}
          alt=""
          sizes={sizes}
          priority={priority}
          optimise={priority}
          className="transition-transform duration-700 ease-out-expo group-hover:scale-105"
        />
        {rank !== undefined && (
          <span className="absolute top-3 left-3 rounded-full bg-bg/70 px-2.5 py-0.5 font-mono text-xs backdrop-blur-sm">
            #{rank}
          </span>
        )}
        {badge}
        <WatchlistButton item={item} />
      </MorphFrame>
      <div className="mt-3 flex justify-between gap-3">
        <h3 className="min-w-0 text-base font-semibold">
          {/* The link's ::after covers the whole card, so anywhere but the watchlist button opens the title. */}
          <TitleLink
            href={titleHref(item)}
            transitionTypes={["page"]}
            draggable={false}
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-3 focus-visible:after:outline-accent"
          >
            {item.title}
            <CardPending />
          </TitleLink>
        </h3>
        {item.rating && (
          <p className="flex-none font-mono text-meta text-fg-soft">
            <span aria-hidden>★ </span>
            <span className="sr-only">Rated </span>
            {item.rating}
          </p>
        )}
      </div>
      <p className="mt-0.5 font-mono text-xs text-muted">{meta}</p>
    </article>
  );
}
