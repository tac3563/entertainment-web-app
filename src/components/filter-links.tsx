import Link from "next/link";
import type { ReactNode } from "react";
import { PendingOverlay } from "@/components/link-pending";

// Filter options as links to the filtered URL: no client state, they work without JavaScript, and
// the back button steps through filter changes. Shared by Browse and Search.

export function ChipLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-current={active ? "true" : undefined}
      className={`relative flex min-h-10 items-center rounded-full border px-4 font-medium transition-[border-color,background-color,color] duration-300 ${
        active ? "border-fg bg-fg text-bg" : "border-line-strong bg-raised text-fg-soft hover:border-fg/40 hover:text-fg"
      }`}
    >
      {children}
      <PendingOverlay />
    </Link>
  );
}

export function Segmented({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-1 self-start rounded-full border border-line bg-bg p-1">{children}</div>;
}

export function SegmentLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-current={active ? "true" : undefined}
      className={`relative flex min-h-10 items-center rounded-full px-4.5 font-medium transition-colors duration-300 ${
        active ? "bg-fg text-bg" : "text-muted hover:text-fg"
      }`}
    >
      {children}
      <PendingOverlay className={`rounded-full ${active ? "bg-fg text-bg" : "bg-bg text-fg"}`} />
    </Link>
  );
}
