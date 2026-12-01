"use client";

import useEmblaCarousel from "embla-carousel-react";
import type { KeyboardEvent, ReactNode } from "react";
import { MediaCard } from "@/components/media-card";
import { NotForMeItem } from "@/components/not-for-me-item";
import type { MediaItem } from "@/types/media";

type TrendingRailProps = {
  items: MediaItem[];
  /** Rank of the first item, so the rail can continue the hero's numbering. Null for no ranks. */
  startRank?: number | null;
  /** What the carousel holds, for screen readers. */
  label?: string;
  /** Per-card badges keyed by `MediaItem.key`, rendered on the server. */
  badges?: Record<string, ReactNode>;
};

export function TrendingRail({ items, startRank = 1, badges, label = "Trending titles" }: TrendingRailProps) {
  const [viewportRef, embla] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
    skipSnaps: true,
  });

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      embla?.scrollNext();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      embla?.scrollPrev();
    }
  }

  return (
    <div
      ref={viewportRef}
      // Vertical padding leaves room for the card's hover lift, which overflow-hidden would otherwise clip.
      className="-mx-(--gutter) -mt-2 cursor-grab touch-pan-y overflow-hidden pt-2 pb-2 select-none active:cursor-grabbing"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      // Stop the browser's native image drag from hijacking the gesture.
      onDragStart={(event) => event.preventDefault()}
    >
      <ul className="flex gap-5 px-(--gutter)">
        {items.map((item, i) => (
          <NotForMeItem key={item.key} itemKey={item.key} title={item.title} className="w-[min(300px,80vw)] flex-none">
            <MediaCard item={item} rank={startRank === null ? undefined : startRank + i} sizes="300px" badge={badges?.[item.key]} />
          </NotForMeItem>
        ))}
      </ul>
    </div>
  );
}
