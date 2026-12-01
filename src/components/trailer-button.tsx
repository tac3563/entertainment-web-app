"use client";

import { useState } from "react";
import { CloseIcon, PlayIcon } from "@/components/icons";
import { Spinner } from "@/components/spinner";
import type { Trailer } from "@/types/media";

type TrailerButtonProps = {
  trailer: Trailer;
  /** The film or show's title, for the button and player labels. */
  title: string;
};

export function TrailerButton({ trailer, title }: TrailerButtonProps) {
  const [open, setOpen] = useState(false);
  const label = trailer.type === "Teaser" ? "Play teaser" : "Play trailer";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-full bg-fg px-5.5 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-103 active:scale-95"
      >
        <PlayIcon />
        {label}
      </button>
      {open && <TrailerDialog trailer={trailer} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

// A native modal <dialog> traps focus, closes on Esc and returns focus to the button for free.
// It only mounts while open, so YouTube's player (~500KB) loads on click and stops when closed.
export function TrailerDialog({ trailer, title, onClose }: TrailerButtonProps & { onClose: () => void }) {
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer.key)}?autoplay=1&rel=0&playsinline=1`;

  return (
    <dialog
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      aria-label={`${title}: ${trailer.type.toLowerCase()}`}
      onClose={onClose}
      // Clicks on the backdrop land on the <dialog> itself; clicks on the player don't.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="m-auto w-[min(1100px,calc(100vw-32px))] animate-fade-in overflow-visible bg-transparent p-0 text-fg backdrop:bg-bg/85 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <p className="min-w-0 truncate font-mono text-xs tracking-label text-fg-soft uppercase">{trailer.name}</p>
          <form method="dialog">
            <button
              type="submit"
              autoFocus
              aria-label="Close"
              className="grid size-11 cursor-pointer place-items-center rounded-full bg-raised text-fg transition-[transform,background-color] duration-200 ease-out-expo hover:scale-110 hover:bg-line-strong active:scale-90"
            >
              <CloseIcon />
            </button>
          </form>
        </div>
        <div className="relative aspect-video overflow-hidden rounded-2xl bg-raised shadow-2xl">
          {/* Sits behind the player, so it shows until YouTube paints over it. */}
          <Spinner size={32} label="Loading player" className="absolute inset-0 text-fg-soft" />
          <iframe
            src={src}
            title={`${title}: ${trailer.name}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="relative size-full"
          />
        </div>
      </div>
    </dialog>
  );
}
