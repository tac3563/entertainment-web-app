"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { LinkDevice } from "@/components/link-device";
import { ListMenu } from "@/components/list-menu";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { ServiceBadgeView } from "@/components/service-badge-view";
import { ShareList } from "@/components/share-list";
import { StartVote } from "@/components/start-vote";
import { WatchedChip } from "@/components/watched-chip";
import { site } from "@/config/site";
import { useMyStreaming } from "@/hooks/use-my-streaming";
import { useWatchlist } from "@/hooks/use-watchlist";
import type { MediaItem } from "@/types/media";

type Show = "all" | "mine";
type Status = "to-watch" | "watched" | "all";

const SORTS = [
  { id: "newest", label: "Recently added" },
  { id: "oldest", label: "Oldest first" },
  { id: "rating", label: "Highest rated" },
  { id: "yours", label: "Your rating" },
  { id: "title", label: "A to Z" },
] as const;
type Sort = (typeof SORTS)[number]["id"];

/** `items` comes oldest saved first, which is also the tie-break for the other sorts. */
function sortItems(items: MediaItem[], sort: Sort, yourRating: (key: string) => number): MediaItem[] {
  if (sort === "oldest") return items;
  if (sort === "newest") return [...items].reverse();
  const sorted = [...items];
  if (sort === "rating") sorted.sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0));
  if (sort === "yours") sorted.sort((a, b) => yourRating(b.key) - yourRating(a.key));
  if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }));
  return sorted;
}

/** The active list, switched with the dropdown. */
export function WatchlistView() {
  const { ready, items, allItems, lists, activeList: open, watched, hidden, allowAll } = useWatchlist();
  const footer = (
    <footer className="flex flex-col gap-3 border-t border-line pt-6 text-muted">
      <HiddenNote count={Object.keys(hidden).length} onShowAgain={allowAll} />
      <div className="flex flex-wrap gap-x-1.5 gap-y-1">
        <p>Your lists are kept safe on Cue, no account needed.</p>
        <LinkDevice />
      </div>
    </footer>
  );
  const keys = items.map((item) => item.key);
  const streaming = useMyStreaming(keys);
  const [show, setShow] = useState<Show>("all");
  // Starts on everything: a title marked watched from its card stays put (with a chip) rather than vanishing mid-click.
  const [status, setStatus] = useState<Status>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const sortId = useId();

  if (!ready || !open) {
    return (
      <Section id="watchlist" as="h1" title={site.watchlist.nav}>
        <MediaGridSkeleton count={4} />
      </Section>
    );
  }

  if (allItems.length === 0 && lists.length === 1) {
    return (
      <Section id="watchlist" as="h1" title={site.watchlist.nav}>
        <MediaGrid
          items={[]}
          empty={
            <>
              Nothing saved yet. Press <span className="text-fg">+</span> on any title to keep it here.{" "}
              <Link href="/" className="link-inline">
                See what&apos;s trending
              </Link>
            </>
          }
        />
        {footer}
      </Section>
    );
  }

  const titles = streaming?.titles ?? {};
  const isOnMine = (key: string) => (titles[key]?.length ?? 0) > 0;
  const onMineCount = items.filter((item) => isOnMine(item.key)).length;
  // The toggle only means something once we know the visitor has services saved.
  const canFilter = streaming?.hasServices === true;
  const filtering = canFilter && show === "mine";

  const watchedCount = items.filter((item) => item.key in watched).length;
  const byStatus =
    watchedCount === 0 || status === "all"
      ? items
      : items.filter((item) => (status === "watched") === item.key in watched);
  const shown = filtering ? byStatus.filter((item) => isOnMine(item.key)) : byStatus;
  const sorted = sortItems(shown, sort, (key) => watched[key]?.rating ?? 0);
  const movies = sorted.filter((item) => item.kind !== "tv");
  const tv = sorted.filter((item) => item.kind === "tv");
  const badges = Object.fromEntries(
    items.map((item) => [
      item.key,
      <>
        {titles[item.key] && <ServiceBadgeView yours={titles[item.key]} />}
        {watched[item.key] && <WatchedChip rating={watched[item.key].rating} />}
      </>,
    ]),
  );

  return (
    <div className="flex flex-col gap-14">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-display-lg leading-none font-extrabold tracking-display">
            {site.watchlist.nav}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <ListMenu open={open} />
            <p className="text-muted" aria-live="polite">
              {items.length} {items.length === 1 ? "title" : "titles"}
              {canFilter && `, ${onMineCount} on your services`}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {items.length > 0 && (
              <>
                <StartVote keys={keys} lists={1} label="Vote on this list with friends" />
                <ShareList items={items} label={lists.length > 1 ? "Share this list" : "Share my list"} />
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <label htmlFor={sortId} className="font-mono text-xs text-muted">
              Sort
            </label>
            <select
              id={sortId}
              value={sort}
              onChange={(event) => setSort(SORTS.find((option) => option.id === event.target.value)?.id ?? "newest")}
              className="min-h-10 cursor-pointer rounded-full border border-line-strong bg-surface px-3.5 text-fg transition-colors hover:border-accent"
            >
              {SORTS.filter((option) => option.id !== "yours" || watchedCount > 0).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {watchedCount > 0 && (
            <ToggleGroup
              label="Watched"
              value={status}
              onChange={setStatus}
              options={[
                { id: "all", label: "All" },
                { id: "to-watch", label: `To watch (${items.length - watchedCount})` },
                { id: "watched", label: `Watched (${watchedCount})` },
              ]}
            />
          )}
          {canFilter && (
            <ToggleGroup
              label="Show"
              value={show}
              onChange={setShow}
              options={[
                { id: "all", label: "All" },
                { id: "mine", label: "On my services" },
              ]}
            />
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <MediaGrid
          items={[]}
          empty={
            <>
              Nothing on &ldquo;{open.name}&rdquo; yet. Titles you save go here while it&apos;s your list, or press{" "}
              <span className="text-fg">⋯</span> on any card to add it to a list.{" "}
              <Link href="/browse" className="link-inline">
                Find something
              </Link>
            </>
          }
        />
      ) : filtering && shown.length === 0 ? (
        <MediaGrid
          items={[]}
          empty={
            <>
              None of your saved titles are included with your services right now.{" "}
              <Link href="/browse" className="link-inline">
                Browse what&apos;s on them
              </Link>
            </>
          }
        />
      ) : shown.length === 0 ? (
        <MediaGrid
          items={[]}
          empty={
            status === "to-watch"
              ? "You've watched everything on this list. Time to add something new."
              : "Nothing on this list is marked watched yet."
          }
        />
      ) : (
        <>
          {movies.length > 0 && (
            <Section id="saved-movies" title="Movies">
              <MediaGrid items={movies} badges={badges} showNotForMe />
            </Section>
          )}
          {tv.length > 0 && (
            <Section id="saved-tv" title="TV series">
              <MediaGrid items={tv} badges={badges} showNotForMe />
            </Section>
          )}
        </>
      )}
      {footer}
    </div>
  );
}

function ToggleGroup<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <div role="group" aria-label={label} className="flex animate-fade-in gap-1 rounded-full border border-line bg-surface p-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          aria-pressed={value === option.id}
          className={`min-h-10 cursor-pointer rounded-full px-4.5 font-medium transition-colors duration-300 ${
            value === option.id ? "bg-fg text-bg" : "text-muted hover:text-fg"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** How many titles you've said "Not for me" to, with a way to let them all back in. */
function HiddenNote({ count, onShowAgain }: { count: number; onShowAgain: () => void }) {
  if (count === 0) return null;
  return (
    <p>
      You&apos;ve said &ldquo;Not for me&rdquo; to {count} {count === 1 ? "title" : "titles"}, so {count === 1 ? "it's" : "they're"}{" "}
      left out of suggestions, Browse and picks.{" "}
      <button type="button" onClick={onShowAgain} className="cursor-pointer font-medium link-inline">
        Show {count === 1 ? "it" : "them"} again
      </button>
    </p>
  );
}
