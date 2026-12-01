"use client";

import Link from "next/link";
import { useState } from "react";
import { ListSelect } from "@/components/list-select";
import { StartVote } from "@/components/start-vote";
import { useWatchlist } from "@/hooks/use-watchlist";

/** Start a room straight from one of your lists, with no sharing-to-yourself first. */
export function VoteFromMyList() {
  const { ready, lists, activeList, itemsIn } = useWatchlist();
  const [listId, setListId] = useState<string | null>(null);
  const list = lists.find((l) => l.id === listId) ?? activeList ?? lists[0];
  const items = list ? itemsIn(list.id) : [];

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-panel">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-2xl font-bold tracking-heading">Start from my list</h2>
        <p className="text-fg-soft">
          {!ready
            ? "Checking your list…"
            : items.length > 0
              ? `Your ${items.length} saved ${items.length === 1 ? "title goes" : "titles go"} into the vote, and everyone who joins can add theirs.`
              : "Nothing saved yet? Vote on what's popular on your services, and everyone who joins can add their own lists."}
        </p>
      </div>
      {ready && list && lists.length > 1 && <ListSelect lists={lists} value={list.id} onChange={setListId} />}
      {ready && items.length > 0 ? (
        <StartVote keys={items.map((item) => item.key)} lists={1} label="Start a vote" />
      ) : (
        ready && (
          <div className="flex flex-wrap gap-3">
            <StartVote popular label="Vote on what's popular" />
            <Link
              href="/browse"
              className="flex min-h-11 w-fit items-center rounded-full border border-line-strong px-5 font-semibold transition-[transform,border-color] duration-300 ease-out-expo hover:scale-103 hover:border-fg/40 active:scale-95"
            >
              Find something to save
            </Link>
          </div>
        )
      )}
    </div>
  );
}
