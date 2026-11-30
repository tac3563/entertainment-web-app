"use client";

import { useMemo } from "react";
import { CheckIcon, PlusIcon } from "@/components/icons";
import { MediaGrid, Section } from "@/components/media-grid";
import { ServiceBadgeView } from "@/components/service-badge-view";
import { useMyStreaming } from "@/hooks/use-my-streaming";
import { useWatchlist } from "@/hooks/use-watchlist";
import { listTitle } from "@/lib/shared-lists";
import type { MediaItem } from "@/types/media";

export type ResolvedList = { name: string | null; items: MediaItem[] };

/** Shared lists, read-only, with your services marked and a way to save their titles. */
export function ListView({ lists }: { lists: ResolvedList[] }) {
  const keys = useMemo(() => lists.flatMap((list) => list.items.map((item) => item.key)), [lists]);
  const streaming = useMyStreaming(keys);
  const badges = Object.fromEntries(
    Object.entries(streaming?.titles ?? {}).map(([key, yours]) => [key, <ServiceBadgeView key={key} yours={yours} />]),
  );

  return (
    <div className="flex flex-col gap-14">
      {lists.map((list, i) => (
        <Section
          key={i}
          id={`list-${i}`}
          as={i === 0 ? "h1" : "h2"}
          title={listTitle(list.name)}
          action={<SaveAll items={list.items} />}
        >
          <p className="-mt-2 text-fg-soft">
            {list.items.length} {list.items.length === 1 ? "film or series" : "films and series"}
            {streaming?.hasServices &&
              `, ${list.items.filter((item) => (streaming.titles[item.key]?.length ?? 0) > 0).length} on your services`}
            . Press <span className="text-fg">+</span> on any to save it to your list.
          </p>
          <MediaGrid items={list.items} badges={badges} />
        </Section>
      ))}
    </div>
  );
}

function SaveAll({ items }: { items: MediaItem[] }) {
  const { ready, isSaved, addAll } = useWatchlist();
  const unsaved = items.filter((item) => !isSaved(item.key));
  const done = ready && unsaved.length === 0;

  return (
    <button
      type="button"
      onClick={() => addAll(unsaved)}
      disabled={!ready || done}
      aria-live="polite"
      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-surface px-5 font-semibold transition-[transform,border-color,opacity] duration-300 ease-out-expo hover:scale-[1.03] hover:border-fg/40 active:scale-95 disabled:cursor-default disabled:opacity-70 disabled:hover:scale-100"
    >
      {done ? <CheckIcon className="text-accent" /> : <PlusIcon />}
      {done ? "All saved to your list" : `Save all${unsaved.length < items.length ? ` (${unsaved.length} new)` : ""}`}
    </button>
  );
}
