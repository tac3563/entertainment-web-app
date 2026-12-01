import type { NextRequest } from "next/server";
import { listImage } from "@/lib/og";
import { parseLists } from "@/lib/shared-lists";

// The link preview for /list. A plain route rather than opengraph-image.tsx, because the image
// depends on the list in the query string, which opengraph-image routes don't receive.
export async function GET(request: NextRequest) {
  return listImage(parseLists(request.nextUrl.searchParams.getAll("l")));
}
