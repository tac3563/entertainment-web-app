import { NextResponse, type NextRequest } from "next/server";
import { yourServicesOn } from "@/lib/my-streaming";
import { getMyServices } from "@/lib/preferences";
import { isRateLimited, LIMITS } from "@/lib/rate-limit";
import { resolveRegion } from "@/lib/region";
import { MAX_POOL } from "@/lib/rooms";
import { getServices, getStreamingIds } from "@/lib/tmdb";
import type { MediaKind, Provider } from "@/types/media";

// Which of the visitor's services each title is on, for lists that render in the browser (the
// watchlist lives in localStorage). Server-rendered lists use <ServiceBadge> instead.
//   GET /api/my-streaming?t=movie-550,tv-1396

export type MyStreamingResponse = {
  /** False when no services are saved: there's nothing to badge or filter by. */
  hasServices: boolean;
  /** Keyed by `MediaItem.key`. Titles on none of your services have an empty list. */
  titles: Record<string, Pick<Provider, "id" | "name" | "logoPath">[]>;
};

/** A whole room's deck, and a cap on how many TMDb lookups one request makes. */
const MAX_TITLES = MAX_POOL;
const KEY = /^(movie|tv)-(\d{1,10})$/;

function parseKey(key: string): { key: string; kind: MediaKind; id: number } | null {
  const match = KEY.exec(key);
  if (!match) return null;
  const kind: MediaKind = match[1] === "tv" ? "tv" : "movie";
  return { key, kind, id: Number(match[2]) };
}

export async function GET(request: NextRequest) {
  const keys = [...new Set((request.nextUrl.searchParams.get("t") ?? "").split(","))]
    .map(parseKey)
    .filter((parsed) => parsed !== null)
    .slice(0, MAX_TITLES);

  const mine = await getMyServices();
  if (mine.length === 0 || keys.length === 0) {
    return json({ hasServices: mine.length > 0, titles: {} });
  }

  // Each title can be a TMDb call, so the limit counts titles. The hook keeps its last answer on a 429.
  if (await isRateLimited(LIMITS.streamingLookups, keys.length)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "600" } });
  }

  const region = await resolveRegion(undefined);
  const context = { mine: new Set(mine), services: await getServices(region) };

  const titles = await Promise.all(
    keys.map(async ({ key, kind, id }) => {
      const streaming = await getStreamingIds(kind, id, region);
      const yours = yourServicesOn(streaming, context).map(({ id, name, logoPath }) => ({ id, name, logoPath }));
      return [key, yours] as const;
    }),
  );

  return json({ hasServices: true, titles: Object.fromEntries(titles) });
}

function json(body: MyStreamingResponse) {
  // Depends on this visitor's cookies, so never share it between visitors.
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
