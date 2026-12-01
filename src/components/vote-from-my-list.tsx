"use client";

import Link from "next/link";
import { StartVote } from "@/components/start-vote";
import { useWatchlist } from "@/hooks/use-watchlist";

/** Start a room straight from My cue, with no sharing-to-yourself first. */
export function VoteFromMyList({ variant = "card" }: { variant?: "card" | "button" }) {
  const { ready, items } = useWatchlist();
  const keys = items.map((item) => item.key);

  if (variant === "button") {
    return ready && items.length > 0 ? <StartVote keys={keys} lists={1} label="Vote on my list with friends" /> : null;
  }

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-[clamp(20px,3vw,28px)]">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-2xl font-bold tracking-[-0.03em]">Start from my list</h2>
        <p className="text-fg-soft">
          {!ready
            ? "Checking your list…"
            : items.length > 0
              ? `Your ${items.length} saved ${items.length === 1 ? "title goes" : "titles go"} into the vote, and everyone who joins can add theirs.`
              : "Save a few titles first, then everyone votes on them together."}
        </p>
      </div>
      {ready && items.length > 0 ? (
        <StartVote keys={keys} lists={1} label="Start a vote" />
      ) : (
        <Link
          href="/browse"
          className="flex min-h-11 w-fit items-center rounded-full border border-line-strong px-5 font-semibold transition-[transform,border-color] duration-300 ease-out-expo hover:scale-[1.03] hover:border-fg/40 active:scale-95"
        >
          Find something to save
        </Link>
      )}
    </div>
  );
}
