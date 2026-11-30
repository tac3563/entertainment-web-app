"use client";

import { useLinkStatus } from "next/link";
import { Spinner } from "@/components/spinner";

// Loading feedback for whichever <Link> these sit inside. useLinkStatus only reports pending
// when the navigation actually waits, so instant (prefetched) clicks show nothing.

/** Covers the link with its own background and a spinner, so the layout doesn't shift. */
export function PendingOverlay({ className = "rounded-full bg-inherit" }: { className?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span className={`absolute inset-0 grid animate-fade-in place-items-center ${className}`}>
      <Spinner size={16} label="Loading" />
    </span>
  );
}

/** A spinner over a media card's image while its title page loads. */
export function CardPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span className="absolute inset-x-0 top-0 z-[5] grid aspect-[16/10] animate-fade-in place-items-center rounded-2xl bg-bg/45 backdrop-blur-[2px]">
      <Spinner size={26} label="Loading" />
    </span>
  );
}

/** A small inline spinner after a link's text. */
export function InlinePending() {
  const { pending } = useLinkStatus();
  return pending ? <Spinner size={14} label="Loading" className="ml-1" /> : null;
}
