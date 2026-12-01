"use client";

import Link from "next/link";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { voteAction } from "@/app/room/actions";
import { CheckIcon, CloseIcon } from "@/components/icons";
import { ServiceBadgeView } from "@/components/service-badge-view";
import { TmdbImage } from "@/components/tmdb-image";
import { useMyStreaming } from "@/hooks/use-my-streaming";
import { SWIPE_OUT_MS, useSwipe } from "@/hooks/use-swipe";
import { kindLabel, titleHref, type MediaItem } from "@/types/media";

type VoteDeckProps = {
  roomId: string;
  /** The pool, in deck order. */
  items: MediaItem[];
  /** Your votes so far, from the server. */
  votes: Record<string, boolean>;
  /** The title you've vetoed, if any. */
  veto: string | null;
};

/**
 * One card at a time: yes or no, by swiping the card, with the buttons or with the arrow keys. Votes show straight away
 * (useOptimistic) and are saved in the background. "Back" returns to your last vote to change it.
 */
export function VoteDeck({ roomId, items, votes, veto }: VoteDeckProps) {
  const [optimistic, addOptimistic] = useOptimistic(votes, (current, vote: { key: string; yes: boolean }) => ({
    ...current,
    [vote.key]: vote.yes,
  }));
  const [optimisticVeto, setOptimisticVeto] = useOptimistic(veto);
  const [, startTransition] = useTransition();
  // Set by the Veto and "Seen it" buttons just before the card flies off, so the swipe's no becomes a
  // veto, or its yes a "seen it, would rewatch".
  const vetoing = useRef(false);
  const seeing = useRef(false);
  const [failed, setFailed] = useState(false);
  // A card you've gone back to, to change your vote. Otherwise the deck shows the next unvoted one.
  const [revisit, setRevisit] = useState<string | null>(null);
  const history = useRef<string[]>([]);

  const remaining = items.filter((item) => !(item.key in optimistic));
  const current = items.find((item) => item.key === revisit) ?? remaining[0] ?? null;
  const done = items.length - remaining.length;

  const streaming = useMyStreaming(items.map((item) => item.key));

  function vote(yes: boolean) {
    if (!current) return;
    const key = current.key;
    const veto = !yes && vetoing.current;
    const seen = yes && seeing.current;
    vetoing.current = false;
    seeing.current = false;
    history.current.push(key);
    setRevisit(null);
    setFailed(false);
    startTransition(async () => {
      addOptimistic({ key, yes });
      if (veto) setOptimisticVeto(key);
      const ok = await voteAction(roomId, key, veto ? "veto" : seen ? "seen" : yes ? "yes" : "no");
      if (!ok) setFailed(true);
    });
  }

  const swipe = useSwipe(vote);

  function back() {
    const last = history.current.pop() ?? items.findLast((item) => item.key in optimistic)?.key ?? null;
    setRevisit(last);
  }

  // Arrow keys vote while the deck is on screen, unless you're typing somewhere.
  const voteRef = useRef(swipe.finish);
  useEffect(() => {
    voteRef.current = swipe.finish;
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "ArrowLeft") voteRef.current(false);
      if (event.key === "ArrowRight") voteRef.current(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!current) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-3xl border border-line bg-surface p-[clamp(20px,3vw,32px)]">
        <p className="flex items-center gap-2.5 text-lg font-semibold">
          <span className="grid size-7 place-items-center rounded-full bg-accent text-bg" aria-hidden>
            <CheckIcon size={14} />
          </span>
          You&apos;ve voted on all {items.length}
        </p>
        <p className="text-fg-soft">Matches show up below as the others finish. This page updates by itself.</p>
        {items.length > 0 && (
          <button type="button" onClick={back} className="cursor-pointer font-medium text-accent hover:text-accent-soft">
            Change my last vote
          </button>
        )}
      </div>
    );
  }

  const meta = [current.year, kindLabel(current.kind), current.genre].filter(Boolean).join(" · ");
  const yours = streaming?.titles[current.key] ?? [];
  const previous = optimistic[current.key];

  return (
    <section aria-label="Vote" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4 font-mono text-xs text-muted">
        <span aria-live="polite">
          {Math.min(done + 1, items.length)} of {items.length}
          {previous !== undefined && ` · you said ${previous ? "yes" : "no"}`}
        </span>
        {done > 0 && (
          <button type="button" onClick={back} className="cursor-pointer text-accent hover:text-accent-soft">
            ← Back
          </button>
        )}
      </div>

      {/* The drag moves this wrapper: the card's own rise animation would override a transform on it. */}
      <div
        key={current.key}
        {...swipe.handlers}
        style={{
          transform: swipe.leaving
            ? `translateX(${swipe.leaving === "right" ? 120 : -120}%) rotate(${swipe.leaving === "right" ? 12 : -12}deg)`
            : swipe.dx
              ? `translateX(${swipe.dx}px) rotate(${swipe.dx / 24}deg)`
              : undefined,
          transition: swipe.dragging ? "none" : `transform ${SWIPE_OUT_MS}ms ease-out`,
        }}
        className="relative cursor-grab touch-pan-y select-none active:cursor-grabbing"
      >
        <SwipeStamp yes dx={swipe.dx} threshold={swipe.threshold} leaving={swipe.leaving} />
        <SwipeStamp yes={false} dx={swipe.dx} threshold={swipe.threshold} leaving={swipe.leaving} />
        <article className="relative grid animate-rise overflow-hidden rounded-[28px] bg-raised md:grid-cols-[1.3fr_1fr]">
          <div className="relative aspect-[16/10] md:aspect-auto md:min-h-[360px]">
            <TmdbImage path={current.backdropPath} alt="" sizes="(min-width: 768px) 60vw, 100vw" priority />
            <ServiceBadgeView yours={yours} />
          </div>
          <div className="flex flex-col gap-3 p-[clamp(20px,3vw,32px)]">
            <h2 className="font-display text-[clamp(28px,3.5vw,44px)] leading-[0.95] font-extrabold tracking-[-0.04em] text-balance">
              {current.title}
            </h2>
            <p className="font-mono text-[13px] text-fg-soft">
              {meta}
              {current.rating && ` · ★ ${current.rating}`}
            </p>
            {current.overview && <p className="line-clamp-5 text-fg-soft">{current.overview}</p>}
            <Link
              href={titleHref(current)}
              target="_blank"
              className="mt-auto w-fit font-medium text-accent hover:text-accent-soft"
            >
              Trailer and details <span className="sr-only">(opens in a new tab)</span> ↗
            </Link>
          </div>
        </article>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => swipe.finish(false)}
          className="flex min-h-14 cursor-pointer items-center justify-center gap-2.5 rounded-full border border-line-strong bg-surface text-lg font-semibold transition-[transform,border-color] duration-200 ease-out-expo hover:border-fg/40 active:scale-95"
        >
          <CloseIcon size={18} /> No <kbd className="hidden font-mono text-xs text-muted sm:inline" aria-hidden>←</kbd>
        </button>
        <button
          type="button"
          onClick={() => swipe.finish(true)}
          className="flex min-h-14 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-accent text-lg font-semibold text-bg transition-transform duration-200 ease-out-expo hover:scale-[1.02] active:scale-95"
        >
          <CheckIcon size={18} /> Yes <kbd className="hidden font-mono text-xs opacity-70 sm:inline" aria-hidden>→</kbd>
        </button>
      </div>
      <button
        type="button"
        onClick={() => {
          seeing.current = true;
          swipe.finish(true);
        }}
        className="mx-auto cursor-pointer font-medium text-fg-soft hover:text-fg"
      >
        Seen it, would watch again
      </button>
      <p className="text-center text-[13px] text-muted">
        {optimisticVeto === current.key ? (
          "You vetoed this one, so it won't match for anyone."
        ) : (
          <>
            Really not this one?{" "}
            <button
              type="button"
              onClick={() => {
                vetoing.current = true;
                swipe.finish(false);
              }}
              className="cursor-pointer font-medium text-accent hover:text-accent-soft"
            >
              {optimisticVeto ? "Move your veto here" : "Veto it"}
            </button>{" "}
            — it won&apos;t match for anyone. {optimisticVeto ? "You've used your one veto." : "You get one."}
          </>
        )}
      </p>
      {failed && (
        <p role="alert" className="text-accent-soft">
          That vote didn&apos;t save. Check your connection and vote again.
        </p>
      )}
    </section>
  );
}

/** "Yes" or "No" fading in on the card as it's dragged that way. */
function SwipeStamp({ yes, dx, threshold, leaving }: { yes: boolean; dx: number; threshold: number; leaving: "left" | "right" | null }) {
  const towards = yes ? dx > 0 || leaving === "right" : dx < 0 || leaving === "left";
  const strength = leaving ? 1 : Math.min(Math.abs(dx) / threshold, 1);
  return (
    <span
      aria-hidden
      style={{ opacity: towards ? strength : 0 }}
      className={`pointer-events-none absolute top-6 z-20 rounded-xl border-4 px-4 py-1 font-display text-3xl font-extrabold tracking-[-0.02em] uppercase ${
        yes ? "left-6 -rotate-12 border-accent text-accent" : "right-6 rotate-12 border-fg text-fg"
      }`}
    >
      {yes ? "Yes" : "No"}
    </span>
  );
}
