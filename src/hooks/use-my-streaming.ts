"use client";

import { useEffect, useState } from "react";
import type { MyStreamingResponse } from "@/app/api/my-streaming/route";

/**
 * Which of the visitor's services each title is on, from `/api/my-streaming`. Null until the
 * first answer arrives. Keeps the last answer while a new one loads, so badges don't flicker
 * when a title is added or removed.
 */
export function useMyStreaming(keys: string[]): MyStreamingResponse | null {
  const [data, setData] = useState<MyStreamingResponse | null>(null);
  const query = [...keys].sort().join(",");

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    fetch(`/api/my-streaming?t=${encodeURIComponent(query)}`, { signal: controller.signal })
      .then((res): Promise<MyStreamingResponse> | null => (res.ok ? res.json() : null))
      .then((body) => body && setData(body))
      // An abort (keys changed) or a network blip just means no badges for now.
      .catch(() => {});
    return () => controller.abort();
  }, [query]);

  return data;
}
