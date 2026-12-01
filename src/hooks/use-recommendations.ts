"use client";

import { useEffect, useState } from "react";
import type { RecommendationsResponse } from "@/app/api/recommendations/route";
import type { MediaItem } from "@/types/media";

/**
 * TMDb's recommendations for one saved title, from `/api/recommendations`. Fetched in the browser
 * because saved titles live in localStorage. Null until they arrive (or with no title).
 */
export function useRecommendations(key: string | null): { key: string; items: MediaItem[] } | null {
  const [data, setData] = useState<{ key: string; items: MediaItem[] } | null>(null);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch(`/api/recommendations?t=${encodeURIComponent(key)}`, { signal: controller.signal })
      .then((res): Promise<RecommendationsResponse> | null => (res.ok ? res.json() : null))
      .then((body) => body && setData({ key, items: body.items }))
      // An abort (the title changed) or a network blip just means no rail for now.
      .catch(() => {});
    return () => controller.abort();
  }, [key]);

  // Only answers for the title asked about, so a stale rail never shows under a new heading.
  return data && data.key === key ? data : null;
}
