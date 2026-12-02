import type { ReactNode } from "react";
import { MediaCard } from "@/components/media-card";
import { NotForMeItem } from "@/components/not-for-me-item";
import type { MediaItem } from "@/types/media";

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))] gap-x-5 gap-y-7";
const SIZES = "(min-width: 1360px) 330px, (min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw";

type MediaGridProps = {
  items: MediaItem[];
  empty?: ReactNode;
  /** Per-card badges keyed by `MediaItem.key`, from `serviceBadges`. */
  badges?: Record<string, ReactNode>;
  /** Show titles you've said "Not for me" to. Your own lists do; suggestions everywhere else don't. */
  showNotForMe?: boolean;
  /** The first card is the page's LCP image, e.g. a shared list with nothing above it. */
  priority?: boolean;
};

export function MediaGrid({ items, empty = "Nothing here yet.", badges, showNotForMe = false, priority = false }: MediaGridProps) {
  if (items.length === 0) {
    return <div className="rounded-2xl border border-dashed border-line-strong p-8 text-muted">{empty}</div>;
  }

  return (
    <ul className={GRID}>
      {items.map((item, i) => {
        const card = <MediaCard item={item} sizes={SIZES} badge={badges?.[item.key]} priority={priority && i === 0} />;
        return showNotForMe ? (
          <li key={item.key} className="animate-fade-in">
            {card}
          </li>
        ) : (
          <NotForMeItem key={item.key} itemKey={item.key} title={item.title} className="animate-fade-in">
            {card}
          </NotForMeItem>
        );
      })}
    </ul>
  );
}

export function MediaGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul className={GRID} aria-busy aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <div className="aspect-card animate-pulse rounded-2xl bg-raised" />
          <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-raised" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-raised" />
        </li>
      ))}
    </ul>
  );
}

type SectionProps = {
  /** The heading, which also names the section (no id: Next keeps visited pages mounted, so ids repeat). */
  title: string;
  /** `h1` for a page's main heading, `h2` for sections within a page. */
  as?: "h1" | "h2";
  action?: ReactNode;
  children: ReactNode;
};

export function Section({ title, as: Heading = "h2", action, children }: SectionProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading className="font-display text-heading leading-tight font-bold tracking-heading text-balance">
          {title}
        </Heading>
        {action}
      </div>
      {children}
    </section>
  );
}
