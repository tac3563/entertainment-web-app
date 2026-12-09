"use client";

import { useSyncExternalStore } from "react";

/**
 * True once the window's load event has fired. False on the server and during hydration. For work
 * that would otherwise compete with the page's first content, like hidden slides and prefetches.
 */
export function usePageLoaded() {
  return useSyncExternalStore(subscribeToLoad, () => document.readyState === "complete", () => false);
}

function subscribeToLoad(onChange: () => void) {
  window.addEventListener("load", onChange);
  return () => window.removeEventListener("load", onChange);
}
