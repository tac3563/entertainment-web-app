"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { rankAction } from "@/app/room/actions";
import { RANK_POINTS, type RoomRanking } from "@/lib/rooms-shared";
import { titleHref, type MediaItem } from "@/types/media";

const PLACES = ["1st", "2nd", "3rd"];

type RankMatchesProps = {
  roomId: string;
  matches: MediaItem[];
  ranking: RoomRanking;
  members: number;
};

/**
 * With several matches: everyone taps their favourites in order (up to 3). Points add up (3, 2, 1),
 * and once everyone has ranked, the group favourite shows. Only totals are ever shown.
 */
export function RankMatches({ roomId, matches, ranking, members }: RankMatchesProps) {
  const [yours, setYours] = useOptimistic(ranking.yours);
  const [, startTransition] = useTransition();
  const favourite = matches.find((item) => item.key === ranking.favourite);

  function toggle(key: string) {
    const next = yours.includes(key) ? yours.filter((k) => k !== key) : [...yours, key].slice(0, RANK_POINTS.length);
    startTransition(async () => {
      setYours(next);
      await rankAction(roomId, next);
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-panel">
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-2xl font-bold tracking-heading">Rank your favourites</h3>
        <p className="text-fg-soft">
          Tap up to {RANK_POINTS.length} in order. Everyone&apos;s picks add up, and the group favourite shows once you&apos;ve all ranked.
        </p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {matches.map((item) => {
          const place = yours.indexOf(item.key);
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => toggle(item.key)}
                aria-pressed={place >= 0}
                disabled={place < 0 && yours.length >= RANK_POINTS.length}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 font-medium transition-[border-color,background-color] duration-300 disabled:cursor-default disabled:opacity-50 ${
                  place >= 0 ? "border-accent bg-accent/15" : "border-line-strong bg-raised hover:border-fg/40"
                }`}
              >
                {place >= 0 && <span className="font-mono text-xs text-accent">{PLACES[place]}</span>}
                {item.title}
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite">
        {favourite ? (
          // The decision: worth more than a line of small print.
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-row border border-accent/40 bg-accent/10 p-4">
            <div className="flex flex-col gap-1">
              <p className="font-mono text-xs tracking-label text-accent uppercase">Group favourite</p>
              <p className="font-display text-display-sm leading-display font-extrabold tracking-title">{favourite.title}</p>
            </div>
            <Link
              href={titleHref(favourite)}
              className="flex min-h-11 items-center rounded-full bg-fg px-5 font-semibold text-bg transition-transform hover:scale-103 active:scale-95"
            >
              Where to watch it →
            </Link>
          </div>
        ) : (
          <p className="text-meta text-muted">
            {ranking.rankedBy} of {members} {ranking.rankedBy === 1 ? "has" : "have"} ranked.
          </p>
        )}
      </div>
    </div>
  );
}
