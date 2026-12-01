"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";
import { markTapped } from "@/hooks/use-tapped-frame";

/**
 * A card's link to its title page. A plain click marks the card's image frame as the one to morph
 * into the title page's hero (see `MorphFrame`).
 */
export function TitleLink({ onClick, ...props }: ComponentProps<typeof Link>) {
  function markCard(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    // A new tab or window isn't a transition on this page.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const frame = event.currentTarget.closest("article")?.querySelector<HTMLElement>("[data-morph-frame]");
    markTapped(frame?.dataset.morphFrame ?? null);
  }

  // A full prefetch includes the title page's header (cached per title), so the hero is already there
  // to morph into when the card is tapped, rather than a loading skeleton.
  return <Link prefetch {...props} onClick={markCard} />;
}
