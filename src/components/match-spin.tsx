"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { spinWinner } from "@/lib/spin";
import { titleHref, type MediaItem } from "@/types/media";

const STEPS = 14;
const STEP_MS = 70;

/**
 * "Can't choose? Spin for it": runs through the room's matches and lands on one. The landing spot is
 * seeded by the room, so everyone who spins gets the same title.
 */
export function MatchSpin({ roomId, matches }: { roomId: string; matches: MediaItem[] }) {
  const [shown, setShown] = useState<MediaItem | null>(null);
  const [spinning, setSpinning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const winnerKey = spinWinner(roomId, matches.map((item) => item.key));
  const winner = matches.find((item) => item.key === winnerKey) ?? null;

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  function spin() {
    if (!winner || timer.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(winner);
    setSpinning(true);
    let step = 0;
    timer.current = setInterval(() => {
      step += 1;
      if (step < STEPS) return setShown(matches[step % matches.length]);
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setSpinning(false);
      setShown(winner);
    }, STEP_MS);
  }

  const landed = shown !== null && !spinning;

  return (
    <div className="flex flex-col items-start gap-4 rounded-3xl border border-line bg-surface p-[clamp(20px,3vw,28px)]">
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-2xl font-bold tracking-[-0.03em]">Can&apos;t choose between them?</h3>
        <p className="text-fg-soft">Spin for it. Everyone in the room lands on the same one.</p>
      </div>
      <p aria-live="polite" className={`font-display text-[clamp(24px,3vw,36px)] leading-tight font-extrabold tracking-[-0.03em] ${landed ? "text-fg" : "text-muted"}`}>
        {shown ? shown.title : "…"}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        {landed ? (
          <Link
            href={titleHref(shown)}
            className="flex min-h-12 items-center rounded-full bg-fg px-6 font-semibold text-bg transition-transform hover:scale-[1.03] active:scale-95"
          >
            Where to watch it →
          </Link>
        ) : (
          <button
            type="button"
            onClick={spin}
            disabled={spinning}
            className="flex min-h-12 cursor-pointer items-center rounded-full bg-accent px-6 font-semibold text-bg transition-transform hover:scale-[1.03] active:scale-95 disabled:cursor-wait"
          >
            {spinning ? "Spinning…" : "Spin for it"}
          </button>
        )}
      </div>
    </div>
  );
}
