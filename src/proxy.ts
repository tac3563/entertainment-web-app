import { NextResponse, type NextRequest } from "next/server";
import { decodeSegment, listHref, parseLists } from "@/lib/shared-lists";

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/list") return redirectOldListLink(request, searchParams.getAll("l"));
  if (pathname === "/list/image") return;
  return serveListPath(request, pathname);
}

// Shared lists used to live in the query string (/list?l=Tom:movie-550,tv-1396). They're in the
// path now (/list/Tom:movie-550,tv-1396), so links already sent around redirect to the new form.
function redirectOldListLink(request: NextRequest, values: string[]) {
  const lists = parseLists(values);
  if (lists.length === 0) return;
  const href = listHref(lists.map((list) => ({ name: list.name, keys: list.titles.map((title) => title.key) })));
  return NextResponse.redirect(new URL(href, request.url), 308);
}

// Every list path is served by the one /list page, with each segment as an `l` param. A page per
// path stored an ISR entry for every list anyone or anything requested. Paths with no readable
// list match no route, so they get the 404 page.
function serveListPath(request: NextRequest, pathname: string) {
  const segments = pathname.split("/").slice(2).filter(Boolean).map(decodeSegment);
  if (parseLists(segments).length === 0) return;

  const url = new URL("/list", request.url);
  for (const segment of segments) url.searchParams.append("l", segment);
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/list", "/list/:path*"] };
