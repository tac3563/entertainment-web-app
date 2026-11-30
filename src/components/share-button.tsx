"use client";

import { useEffect, useState } from "react";
import { CheckIcon, ShareIcon } from "@/components/icons";

type ShareButtonProps = {
  /** The film or show, e.g. "Fight Club (1999)". */
  title: string;
  /** Path to share, e.g. `/movie/550`. Leave out to share the current page as it is (keeping `?region=`). */
  path?: string;
  /** Text for the share sheet. Defaults to "<title>: have a look on Cue". */
  text?: string;
  /** Button label. Defaults to "Share". */
  label?: string;
  /** Extra classes for the button, e.g. to make it a filled pill. */
  className?: string;
};

type Status = "idle" | "copied" | "failed";

// The phone's own share sheet where there is one (WhatsApp, Messages and so on), otherwise copy the
// link. Both need a click, so this only runs in an event handler.
export function ShareButton({ title, path, text, label = "Share", className }: ShareButtonProps) {
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  async function share() {
    const url = new URL(path ?? window.location.href, window.location.origin);
    url.hash = "";
    const data = { title: `${title} · Cue`, text: text ?? `${title}: have a look on Cue`, url: url.href };

    if (typeof navigator.share === "function" && (navigator.canShare?.(data) ?? true)) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        // Closing the share sheet isn't a failure. Anything else falls back to copying.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url.href);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={share}
        className={
          className ??
          "flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-4 font-medium text-fg-soft transition-colors duration-300 hover:text-fg"
        }
      >
        {status === "copied" ? <CheckIcon className="text-accent" /> : <ShareIcon />}
        {status === "copied" ? "Link copied" : label}
      </button>
      <span aria-live="polite" className="sr-only">
        {status === "copied" ? "Link copied" : status === "failed" ? "Couldn't copy the link" : ""}
      </span>
      {status === "failed" && (
        <span className="absolute top-full left-0 mt-1 w-max max-w-[260px] animate-fade-in rounded-xl border border-line-strong bg-surface px-3 py-2 text-[13px] text-fg-soft">
          Couldn&apos;t copy. Copy the address from your browser instead.
        </span>
      )}
    </span>
  );
}
