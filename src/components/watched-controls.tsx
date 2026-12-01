"use client";

import { StarIcon } from "@/components/icons";
import { useWatchlist } from "@/hooks/use-watchlist";
import { MAX_RATING } from "@/lib/my-lists";
import type { MediaItem } from "@/types/media";

/** "Watched it" and, once watched, your rating out of 5. Lives in the save button's panel. */
export function WatchedControls({ item }: { item: MediaItem }) {
  const { watched, setWatched, rate } = useWatchlist();
  const entry = watched[item.key];

  return (
    <fieldset className="mt-1 border-t border-line pt-1">
      <legend className="sr-only">Watched</legend>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3.5 transition-colors hover:bg-raised">
        <input
          type="checkbox"
          checked={entry !== undefined}
          onChange={(event) => setWatched(item.key, event.target.checked)}
          className="size-4 accent-[var(--color-accent)]"
        />
        <span className="font-medium">Watched it</span>
      </label>
      {entry && (
        <div role="group" aria-label={`Your rating for ${item.title}`} className="flex items-center gap-1 px-3 pb-2">
          {Array.from({ length: MAX_RATING }, (_, i) => i + 1).map((stars) => {
            const on = (entry.rating ?? 0) >= stars;
            return (
              <button
                key={stars}
                type="button"
                // Pressing your current rating again clears it.
                onClick={() => rate(item.key, entry.rating === stars ? null : stars)}
                aria-label={`${stars} out of ${MAX_RATING}`}
                aria-pressed={entry.rating === stars}
                className={`grid size-9 cursor-pointer place-items-center rounded-full transition-colors hover:bg-raised ${on ? "text-accent" : "text-muted"}`}
              >
                <StarIcon size={18} filled={on} />
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
