import { NextResponse, type NextRequest } from "next/server";
import { parseTitleKey } from "@/lib/shared-lists";
import { getTitle } from "@/lib/tmdb";
import type { MediaItem } from "@/types/media";

// What TMDb recommends for one title, for "Because you saved X". Saved titles live in localStorage,
// so this is fetched from the browser. The same for everyone, so it can be cached publicly.
//   GET /api/recommendations?t=movie-550

export type RecommendationsResponse = { items: MediaItem[] };

export async function GET(request: NextRequest) {
  const title = parseTitleKey(request.nextUrl.searchParams.get("t") ?? "");
  const details = title ? await getTitle(title.kind, title.id) : null;
  return NextResponse.json({ items: details?.similar ?? [] } satisfies RecommendationsResponse, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
