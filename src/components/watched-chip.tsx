import { StarIcon } from "@/components/icons";

/** "Watched", with your rating if you gave one, in a card's top-left corner. */
export function WatchedChip({ rating }: { rating: number | null }) {
  return (
    <span className="absolute top-2.5 left-2.5 flex animate-fade-in items-center gap-1 rounded-full bg-bg/75 px-2.5 py-1 text-xs font-medium backdrop-blur-sm">
      Watched
      {rating !== null && (
        <span className="flex items-center gap-0.5 text-accent">
          <StarIcon size={12} filled />
          <span className="sr-only">, you rated it</span>
          {rating}
          <span className="sr-only">out of 5</span>
        </span>
      )}
    </span>
  );
}
