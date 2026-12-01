"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import type { TrailerResponse } from "@/app/api/trailer/route";
import { PlayIcon } from "@/components/icons";
import { Spinner } from "@/components/spinner";
import { TrailerDialog } from "@/components/trailer-button";
import type { MediaItem, Trailer } from "@/types/media";

type Status = { state: "idle" } | { state: "loading" } | { state: "none" } | { state: "playing"; trailer: Trailer };

/**
 * "Play trailer" in a card's ⋯ panel. Looks the trailer up when pressed (most cards are never
 * opened), then plays it in the same player as the title page. `onOpen` closes the panel first.
 */
export function CardTrailer({ item, onOpen }: { item: MediaItem; onOpen: () => void }) {
  const [status, setStatus] = useState<Status>({ state: "idle" });

  async function play() {
    setStatus({ state: "loading" });
    try {
      const res = await fetch(`/api/trailer?t=${encodeURIComponent(item.key)}`);
      const { trailer }: TrailerResponse = res.ok ? await res.json() : { trailer: null };
      if (!trailer) return setStatus({ state: "none" });
      onOpen();
      setStatus({ state: "playing", trailer });
    } catch {
      setStatus({ state: "none" });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={play}
        disabled={status.state === "loading" || status.state === "none"}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 text-left font-medium transition-colors hover:bg-raised disabled:cursor-default disabled:text-muted disabled:hover:bg-transparent"
      >
        {status.state === "loading" ? <Spinner size={16} /> : <PlayIcon size={14} />}
        {status.state === "none" ? "No trailer for this one" : status.state === "loading" ? "Finding the trailer…" : "Play trailer"}
      </button>
      {/* Rendered into the page body: the panel this button lives in is hidden once it closes. */}
      {status.state === "playing" &&
        createPortal(
          <TrailerDialog trailer={status.trailer} title={item.title} onClose={() => setStatus({ state: "idle" })} />,
          document.body,
        )}
    </>
  );
}
