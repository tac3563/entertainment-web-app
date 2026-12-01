import { NextResponse, type NextRequest } from "next/server";
import { ensureGuestId, getGuestId, isUuid } from "@/lib/guest";
import { getStoredLibrary, type SaveResult, saveLibrary, type StoredLibrary } from "@/lib/library-store";
import { parseLibrary } from "@/lib/my-lists";
import { isRateLimited, LIMITS } from "@/lib/rate-limit";

// This browser's saved lists, kept on the server by guest id. The browser syncs in the background,
// so these are plain fetches rather than Server Functions: a save can then run with `keepalive` as
// the tab closes, and never queues behind (or refreshes) the page the visitor is on.
//   GET /api/library
//   PUT /api/library  { library, revision }

/** Null revision and library: nothing saved for this browser yet. */
export type LibraryResponse = StoredLibrary | { revision: null; library: null };

/** Far more than 20 lists of titles need, and a cap on what one guest can store. */
const MAX_BYTES = 1_000_000;

export async function GET() {
  const guestId = await getGuestId();
  const stored = guestId ? await getStoredLibrary(guestId) : null;
  return json<LibraryResponse>(stored ?? { revision: null, library: null });
}

export async function PUT(request: NextRequest) {
  if (await isRateLimited(LIMITS.librarySave)) return tooManyRequests();
  const body = await request.text();
  if (body.length > MAX_BYTES) return NextResponse.json({ error: "Too large" }, { status: 413 });

  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Not JSON" }, { status: 400 });
  }
  if (typeof value !== "object" || value === null || !("library" in value) || !("revision" in value)) {
    return NextResponse.json({ error: "Expected { library, revision }" }, { status: 400 });
  }

  const library = parseLibrary(JSON.stringify(value.library));
  const revision = typeof value.revision === "string" && isUuid(value.revision) ? value.revision : null;
  if (!library) return NextResponse.json({ error: "Not a library" }, { status: 400 });
  // A first save adds a row, so making new guests to fill the database is limited harder.
  if (revision === null && (await isRateLimited(LIMITS.libraryCreate))) return tooManyRequests();

  const guestId = await ensureGuestId();
  return json<SaveResult>(await saveLibrary(guestId, library, revision));
}

/** The browser's sync treats any failed save as "try again later", so this needs no body. */
function tooManyRequests() {
  return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "600" } });
}

function json<T>(body: T) {
  // Depends on this visitor's cookie, so never share it between visitors.
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
