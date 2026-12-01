"use client";

import Link from "next/link";
import { useState } from "react";
import { ListMenu } from "@/components/list-menu";
import { MediaGrid, MediaGridSkeleton, Section } from "@/components/media-grid";
import { ServiceBadgeView } from "@/components/service-badge-view";
import { ShareList } from "@/components/share-list";
import { StartVote } from "@/components/start-vote";
import { site } from "@/config/site";
import { useMyStreaming } from "@/hooks/use-my-streaming";
import { useWatchlist } from "@/hooks/use-watchlist";

type Show = "all" | "mine";

/** The active list, switched with the dropdown. */
export function WatchlistView() {
  const { ready, items, allItems, lists, activeList: open } = useWatchlist();
  const keys = items.map((item) => item.key);
  const streaming = useMyStreaming(keys);
  const [show, setShow] = useState<Show>("all");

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
              <Link href="/" className="text-accent hover:text-accent-soft">
                See what&apos;s trending
              </Link>
            </>
          }
        />
      </Section>
    );
  }

  const titles = streaming?.titles ?? {};
  const isOnMine = (key: string) => (titles[key]?.length ?? 0) > 0;
  const onMineCount = items.filter((item) => isOnMine(item.key)).length;
  // The toggle only means something once we know the visitor has services saved.
  const canFilter = streaming?.hasServices === true;
  const filtering = canFilter && show === "mine";

  const shown = filtering ? items.filter((item) => isOnMine(item.key)) : items;
  const movies = shown.filter((item) => item.kind !== "tv");
  const tv = shown.filter((item) => item.kind === "tv");
  const badges = Object.fromEntries(
    Object.entries(titles).map(([key, yours]) => [key, <ServiceBadgeView key={key} yours={yours} />]),
  );

  return (
    <div className="flex flex-col gap-14">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-[clamp(40px,5vw,64px)] leading-none font-extrabold tracking-[-0.045em]">
            {site.watchlist.nav}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <ListMenu open={open} />
            <p className="text-muted" aria-live="polite">
              {items.length} {items.length === 1 ? "title" : "titles"}
              {canFilter && `, ${onMineCount} on your services`}, saved on this device.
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
          {canFilter && (
            <div role="group" aria-label="Show" className="flex animate-fade-in gap-1 rounded-full border border-line bg-surface p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "mine", label: "On my services" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setShow(option.id)}
                  aria-pressed={show === option.id}
                  className={`min-h-10 cursor-pointer rounded-full px-4.5 font-medium transition-colors duration-300 ${
                    show === option.id ? "bg-fg text-bg" : "text-muted hover:text-fg"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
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
              <Link href="/browse" className="text-accent hover:text-accent-soft">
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
              <Link href="/browse" className="text-accent hover:text-accent-soft">
                Browse what&apos;s on them
              </Link>
            </>
          }
        />
      ) : (
        <>
          {movies.length > 0 && (
            <Section id="saved-movies" title="Movies">
              <MediaGrid items={movies} badges={badges} />
            </Section>
          )}
          {tv.length > 0 && (
            <Section id="saved-tv" title="TV series">
              <MediaGrid items={tv} badges={badges} />
            </Section>
          )}
        </>
      )}
    </div>
  );
}
