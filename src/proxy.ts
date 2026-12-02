import { NextResponse, type NextRequest } from "next/server";
import { listHref, parseLists } from "@/lib/shared-lists";

// Shared lists used to live in the query string (/list?l=Tom:movie-550,tv-1396). They're in the
// path now (/list/Tom:movie-550,tv-1396), so links already sent around redirect to the new form.
export function proxy(request: NextRequest) {
  const lists = parseLists(request.nextUrl.searchParams.getAll("l"));
  if (lists.length === 0) return;
  const href = listHref(lists.map((list) => ({ name: list.name, keys: list.titles.map((title) => title.key) })));
  return NextResponse.redirect(new URL(href, request.url), 308);
}

export const config = { matcher: "/list" };
