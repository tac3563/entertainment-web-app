"use client";

import { useState } from "react";
import { ChevronDownIcon, MoreIcon, PlusIcon } from "@/components/icons";
import { useDisclosure } from "@/hooks/use-disclosure";
import { CardTrailer } from "@/components/card-trailer";
import { WatchedControls } from "@/components/watched-controls";
import { useWatchlist } from "@/hooks/use-watchlist";
import { MAX_LIST_NAME, MAX_LISTS } from "@/lib/my-lists";
import type { MediaItem } from "@/types/media";

type AddToListProps = {
  item: MediaItem;
  /** Classes for the button, e.g. to join it onto the save pill. */
  className: string;
  /** An arrow beside a save pill, or ⋯ on a card. */
  icon?: "chevron" | "more";
};

/** "Add to…": tick which of your lists a title is on, or put it on a new one, and mark it watched. */
export function AddToList({ item, className, icon = "chevron" }: AddToListProps) {
  const { lists, listsWith, addAll, removeFrom, createList } = useWatchlist();
  const [naming, setNaming] = useState(false);
  const { expanded, open, close, buttonProps, panelProps } = useDisclosure({ focusKey: naming ? "naming" : "lists", popover: true });
  const on = listsWith(item.key);

  function createWithTitle(formData: FormData) {
    const id = createList(String(formData.get("name") ?? ""));
    if (!id) return;
    addAll([item], id);
    setNaming(false);
  }

  return (
    <div className="flex">
      <button
        type="button"
        onClick={() => {
          if (expanded) return close();
          setNaming(false);
          open();
        }}
        {...buttonProps}
        aria-label={`Add ${item.title} to a list`}
        className={className}
      >
        {icon === "more" ? (
          <MoreIcon />
        ) : (
          <ChevronDownIcon className={`transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
        )}
      </button>

      <div
        {...panelProps}
        className="fixed inset-auto m-0 w-[min(300px,calc(100vw-32px))] animate-fade-in rounded-3xl border border-line-strong bg-surface p-2 text-fg shadow-2xl shadow-bg"
      >
        {naming ? (
          <form action={createWithTitle} className="flex flex-col gap-3 p-2">
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-xs text-muted">New list</span>
              <input
                name="name"
                data-autofocus
                placeholder="e.g. With Sam, Family"
                required
                maxLength={MAX_LIST_NAME}
                autoComplete="off"
                className="min-h-11 rounded-2xl border border-line-strong bg-bg px-4 text-fg outline-none focus:border-accent"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full bg-fg px-4 font-semibold text-bg"
              >
                Create and add
              </button>
              <button
                type="button"
                onClick={() => setNaming(false)}
                className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full border border-line-strong px-4 font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            {icon === "more" && (
              <div className="mb-1 border-b border-line pb-1">
                <CardTrailer item={item} onOpen={() => close({ returnFocus: false })} />
              </div>
            )}
            <fieldset>
              <legend className="px-3.5 pt-2 pb-1 font-mono text-xs text-muted">Save to</legend>
              {lists.map((list) => (
                <label
                  key={list.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3.5 transition-colors hover:bg-raised"
                >
                  <input
                    type="checkbox"
                    checked={on.includes(list.id)}
                    onChange={(event) => (event.target.checked ? addAll([item], list.id) : removeFrom(item.key, list.id))}
                    className="size-4 accent-[var(--color-accent)]"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">{list.name}</span>
                  <span className="font-mono text-xs text-muted">{list.keys.length}</span>
                </label>
              ))}
              {lists.length < MAX_LISTS && (
                <button
                  type="button"
                  onClick={() => setNaming(true)}
                  className="mt-1 flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-2xl border-t border-line px-3.5 pt-1 text-left font-medium text-fg-soft transition-colors hover:bg-raised hover:text-fg"
                >
                  <PlusIcon size={14} /> New list
                </button>
              )}
            </fieldset>
          </>
        )}
        {!naming && <WatchedControls item={item} />}
      </div>
    </div>
  );
}
