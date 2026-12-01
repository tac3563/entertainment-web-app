"use client";

import { useState, type ReactNode } from "react";
import { useWatchlist } from "@/hooks/use-watchlist";

type NotForMeItemProps = {
  itemKey: string;
  title: string;
  className?: string;
  children: ReactNode;
};

/**
 * A list item that leaves out a title you've said "Not for me" to. One you hide while it's on screen
 * turns into a small "Hidden" placeholder with Undo instead, so it doesn't vanish under your cursor.
 */
export function NotForMeItem({ itemKey, title, className, children }: NotForMeItemProps) {
  const { ready, hidden, allowAgain } = useWatchlist();
  const isHidden = itemKey in hidden;
  // Whether it was already hidden when your lists loaded, as opposed to hidden just now.
  const [hiddenAtLoad, setHiddenAtLoad] = useState<boolean | null>(null);
  if (ready && hiddenAtLoad === null) setHiddenAtLoad(isHidden);

  if (isHidden && hiddenAtLoad) return null;
  if (isHidden) {
    return (
      <li className={className}>
        <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong p-4 text-center">
          <p className="text-fg-soft">
            <span className="font-semibold text-fg">{title}</span> won&apos;t be suggested again.
          </p>
          <button
            type="button"
            onClick={() => allowAgain(itemKey)}
            className="cursor-pointer font-medium text-accent hover:text-accent-soft"
          >
            Undo
          </button>
        </div>
      </li>
    );
  }
  return <li className={className}>{children}</li>;
}
