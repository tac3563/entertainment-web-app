"use client";

import { useId, useState, useTransition } from "react";
import { createDeviceLinkAction, type DeviceLinkState } from "@/app/link/actions";
import { CloseIcon } from "@/components/icons";
import { ShareButton } from "@/components/share-button";
import { Spinner } from "@/components/spinner";

/** A link with less than this left is replaced rather than shown again. */
const REUSE_MARGIN_MS = 2 * 60 * 1000;

/** "Use on another device": a one-time link and QR code that give another device these lists. */
export function LinkDevice() {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<DeviceLinkState>(null);
  const [pending, startTransition] = useTransition();
  const dialogId = useId();

  function openDialog() {
    setOpen(true);
    if (link?.status === "ready" && link.expiresAt - Date.now() > REUSE_MARGIN_MS) return;
    startTransition(async () => setLink(await createDeviceLinkAction()));
  }

  return (
    <div className="link-device">
      <button
        type="button"
        onClick={openDialog}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        className="link-inline cursor-pointer"
      >
        Use these lists on another device
      </button>
      {open && (
        <dialog
          id={dialogId}
          ref={(dialog) => {
            if (dialog && !dialog.open) dialog.showModal();
          }}
          aria-labelledby={`${dialogId}-title`}
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          className="m-auto w-[min(460px,calc(100vw-32px))] animate-fade-in rounded-3xl border border-line-strong bg-surface p-6 text-fg backdrop:bg-bg/80 backdrop:backdrop-blur-sm"
        >
          <div className="flex flex-col gap-5">
            <div className="flex items-start justify-between gap-4">
              <h2 id={`${dialogId}-title`} className="font-display text-2xl font-bold tracking-heading">
                Use on another device
              </h2>
              <form method="dialog">
                <button
                  type="submit"
                  aria-label="Close"
                  className="grid size-10 flex-none cursor-pointer place-items-center rounded-full bg-raised transition-colors hover:bg-line-strong"
                >
                  <CloseIcon size={16} />
                </button>
              </form>
            </div>
            <p className="text-fg-soft">
              Scan this with your phone&apos;s camera, or send yourself the link. Both devices then share the same lists and rooms. No account
              needed.
            </p>

            {pending || link === null ? (
              <div className="grid aspect-square w-full max-w-60 place-items-center self-center rounded-2xl bg-raised">
                <Spinner size={28} label="Making a link" className="text-fg-soft" />
              </div>
            ) : link.status === "error" ? (
              <p role="alert" className="text-accent-soft">
                {link.error}
              </p>
            ) : (
              <>
                <div
                  role="img"
                  aria-label="QR code for the link"
                  className="aspect-square w-full max-w-60 self-center overflow-hidden rounded-2xl bg-fg *:size-full"
                  dangerouslySetInnerHTML={{ __html: link.qrSvg }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-meta text-muted">Works once, for 15 minutes.</p>
                  <ShareButton
                    title="My lists"
                    path={new URL(link.url).pathname}
                    text="Open this to use my Cue lists on this device"
                    label="Send the link"
                    copyLabel="Copy link"
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-fg px-5 font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-103 active:scale-95"
                  />
                </div>
              </>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
