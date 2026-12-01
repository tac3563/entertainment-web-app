"use client";

import { AddToList } from "@/components/add-to-list";
import { CheckIcon, PlusIcon } from "@/components/icons";
import { site } from "@/config/site";
import { useWatchlist } from "@/hooks/use-watchlist";
import type { MediaItem } from "@/types/media";

type WatchlistButtonProps = {
  item: MediaItem;
  variant?: "icon" | "pill";
};

/**
 * One tap puts a title on your active list (or takes it off), and the arrow or ⋯ beside it picks
 * other lists. With one list, the copy says "cue"; with several, it names the active list.
 */
export function WatchlistButton({ item, variant = "icon" }: WatchlistButtonProps) {
  const { lists, activeList, isSaved, toggle } = useWatchlist();
  const saved = isSaved(item.key);
  const Icon = saved ? CheckIcon : PlusIcon;
  const listName = lists.length > 1 && activeList ? activeList.name : null;

  if (variant === "pill") {
    const tone = saved ? "border-accent/40 bg-accent/15 text-accent-soft" : "border-fg/30 bg-bg/35 text-fg hover:bg-bg/55";
    const label = listName ? `${saved ? "In" : "Add to"} ${listName}` : saved ? site.watchlist.saved : site.watchlist.add;

    return (
      <div className="flex">
        <button
          type="button"
          onClick={() => toggle(item)}
          aria-pressed={saved}
          className={`flex min-h-12 max-w-[16rem] cursor-pointer items-center gap-2.5 rounded-l-full border py-0 pr-4 pl-5.5 font-semibold transition-[background-color,color] duration-200 ease-out-expo ${tone}`}
        >
          <Icon className="flex-none" />
          <span className="truncate">{label}</span>
        </button>
        <AddToList
          item={item}
          className={`grid min-h-12 cursor-pointer place-items-center rounded-r-full border border-l-0 pr-4 pl-3 transition-[background-color,color] duration-200 ${tone}`}
        />
      </div>
    );
  }

  const target = listName ?? site.watchlist.nav.toLowerCase();
  const round = "grid size-10 cursor-pointer place-items-center rounded-full transition-[transform,background-color,color] duration-200 ease-out-expo hover:scale-110 active:scale-90";

  return (
    <div className="absolute top-2.5 right-2.5 z-10 flex gap-1.5">
      <AddToList item={item} icon="more" className={`${round} bg-bg/60 text-fg backdrop-blur-sm hover:bg-bg/80`} />
      <button
        type="button"
        onClick={() => toggle(item)}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${item.title} from ${target}` : `Add ${item.title} to ${target}`}
        className={`${round} ${saved ? "bg-accent text-bg" : "bg-bg/60 text-fg backdrop-blur-sm hover:bg-bg/80"}`}
      >
        <Icon />
      </button>
    </div>
  );
}
