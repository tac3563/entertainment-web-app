import { NextResponse, type NextRequest } from "next/server";
import { parseTitleKey } from "@/lib/shared-lists";
import { getTrailer } from "@/lib/tmdb";
import type { Trailer } from "@/types/media";

// One title's trailer, fetched when a card's "Play trailer" is pressed rather than for every card.
// The same for everyone, so it can be cached publicly.
//   GET /api/trailer?t=movie-550

export type TrailerResponse = { trailer: Trailer | null };

export async function GET(request: NextRequest) {
  const title = parseTitleKey(request.nextUrl.searchParams.get("t") ?? "");
  const trailer = title ? await getTrailer(title.kind, title.id) : null;
  return NextResponse.json({ trailer } satisfies TrailerResponse, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
