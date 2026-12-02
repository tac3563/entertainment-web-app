"use client";

import { useId, useState } from "react";
import { ShareButton } from "@/components/share-button";
import { listHref, listTitle } from "@/lib/shared-lists";
import type { MediaItem } from "@/types/media";

const NAME_KEY = "cue-name";

function readName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

// Only mounts once the watchlist has loaded in the browser, so reading localStorage while
// setting up state can't cause a hydration mismatch.
export function ShareList({ items, label = "Share my list" }: { items: MediaItem[]; label?: string }) {
  const inputId = useId();
  const [name, setName] = useState(readName);
  const trimmed = name.trim() || null;
  const title = listTitle(trimmed);
  const count = items.length;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-full border border-line bg-surface p-1.5 pl-5">
      <label htmlFor={inputId} className="font-mono text-xs text-muted">
        Shared as
      </label>
      <input
        id={inputId}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          try {
            localStorage.setItem(NAME_KEY, event.target.value);
          } catch {
            // Not remembered next time, but sharing still works.
          }
        }}
        placeholder="Your name (optional)"
        maxLength={30}
        autoComplete="given-name"
        className="min-h-10 w-44 min-w-0 rounded-full bg-transparent px-2 text-fg outline-none placeholder:text-muted"
      />
      <ShareButton
        title={title}
        path={listHref([{ name: trimmed, keys: items.map((item) => item.key) }])}
        text={`${title} on Cue: ${count} ${count === 1 ? "film or series" : "films and series"} to pick from`}
        label={label}
        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-fg px-5 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-103 active:scale-95"
      />
    </div>
  );
}
