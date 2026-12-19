"use client";

import Link from "next/link";
import { useState, type ComponentProps, type MouseEvent } from "react";
import { markTapped } from "@/hooks/use-tapped-frame";

/**
 * A card's link to its title page. A plain click marks the card's image frame as the one to morph
 * into the title page's hero (see `MorphFrame`).
 */
export function TitleLink({ onClick, onMouseEnter, onTouchStart, onFocus, ...props }: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);

  function markCard(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    // A new tab or window isn't a transition on this page.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const frame = event.currentTarget.closest("article")?.querySelector<HTMLElement>("[data-morph-frame]");
    markTapped(frame?.dataset.morphFrame ?? null);
  }

  // A full prefetch includes the title page's header (cached per title), so the hero is already there
  // to morph into when the card is tapped, rather than a loading skeleton. It waits for hover, touch
  // or focus: prefetching every card in view sent a request per card, so one bot scrolling a grid
  // rendered dozens of title pages. Until then `auto` prefetches only the route's shared App Shell.
  return (
    <Link
      prefetch={intent ? true : "auto"}
      {...props}
      onClick={markCard}
      onMouseEnter={(event) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
    />
  );
}
