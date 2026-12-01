"use client";

import { useSyncExternalStore } from "react";

function subscribeToClock(onChange: () => void) {
  const timer = setInterval(onChange, 15_000);
  return () => clearInterval(timer);
}

/** The current minute, so the snapshot only changes once a minute. */
function currentMinute() {
  return Math.floor(Date.now() / 60_000);
}

/**
 * "Finishes at 22:15" if you start a film now, in the visitor's own time zone. Only in the browser:
 * the server doesn't know the time zone, and the time keeps moving.
 */
export function FinishesAt({ minutes }: { minutes: number }) {
  const minute = useSyncExternalStore(subscribeToClock, currentMinute, () => null);
  if (minute === null) return null;
  const end = new Date((minute + minutes) * 60_000);
  return <span>Finishes at {end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>;
}
