"use client";

import Link, { useLinkStatus } from "next/link";
import { Spinner } from "@/components/spinner";

// A link, not a button: `?page=3` is a real URL, so a refresh or a shared link shows the same
// results, and the back button undoes it.
export function LoadMore({ href }: { href: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      className="flex min-h-12 items-center self-center rounded-full border border-line-strong bg-surface px-6 font-semibold transition-[transform,border-color] duration-200 ease-out-expo hover:scale-[1.03] hover:border-fg/40 active:scale-95"
    >
      <Label />
    </Link>
  );
}

function Label() {
  const { pending } = useLinkStatus();
  return (
    <span aria-live="polite" className={`flex items-center gap-2.5 ${pending ? "text-fg-soft" : ""}`}>
      {pending && <Spinner size={16} />}
      {pending ? "Loading more…" : "Load more"}
    </span>
  );
}
