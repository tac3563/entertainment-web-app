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
  /** Label where the button copies (mouse and trackpad), e.g. "Copy invite link". Defaults to `label`. */
  copyLabel?: string;
  /** Extra classes for the button, e.g. to make it a filled pill. */
  className?: string;
};

type Status = "idle" | "copied" | "failed";

/** Phones and tablets, where the share sheet is the natural way to send a link (and offers Copy itself). */
function isTouchDevice() {
  return window.matchMedia("(pointer: coarse)").matches;
}

// On touch devices, the device's share sheet (WhatsApp, Messages, Copy and so on). With a mouse or
// trackpad, copy the link: desktop share menus often have no plain copy, and copying is what people
// want there. Both need a click, so this only runs in an event handler.
export function ShareButton({ title, path, text, label = "Share", copyLabel, className }: ShareButtonProps) {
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

    if (isTouchDevice() && typeof navigator.share === "function" && (navigator.canShare?.(data) ?? true)) {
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

  const copied = status === "copied";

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
        {copied ? <CheckIcon className="text-accent" /> : <ShareIcon />}
        {copied ? (
          "Link copied"
        ) : copyLabel ? (
          <>
            <span className="pointer-coarse:hidden">{copyLabel}</span>
            <span className="hidden pointer-coarse:inline">{label}</span>
          </>
        ) : (
          label
        )}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Link copied" : status === "failed" ? "Couldn't copy the link" : ""}
      </span>
      {status === "failed" && (
        <span className="absolute top-full left-0 mt-1 w-max max-w-[260px] animate-fade-in rounded-xl border border-line-strong bg-surface px-3 py-2 text-[13px] text-fg-soft">
          Couldn&apos;t copy. Copy the address from your browser instead.
        </span>
      )}
    </span>
  );
}
