"use client";

import { useSyncExternalStore } from "react";

// Which card frame was tapped. Only that frame is named: the same title can be on screen twice (a
// rail and a grid), and two boundaries with one name would cancel the transition.
let tapped: string | null = null;
const listeners = new Set<() => void>();

/** Mark a card frame as the one being opened. Synchronous, so the name is set before navigation starts. */
export function markTapped(frameId: string | null) {
  tapped = frameId;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTappedFrame(): string | null {
  return useSyncExternalStore(subscribe, () => tapped, () => null);
}
