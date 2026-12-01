import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { libraries } from "@/db/schema";
import { mergeLibraries } from "@/lib/library-merge";
import type { Library } from "@/lib/my-lists";

// Each guest's saved lists on the server. Saves are compare-and-swap on `revision`: a save made
// from an out-of-date copy is refused and handed the current one, so the browser can merge first.

export type StoredLibrary = { revision: string; library: Library };

export type SaveResult = { status: "saved"; revision: string } | ({ status: "conflict" } & StoredLibrary);

export async function getStoredLibrary(guestId: string): Promise<StoredLibrary | null> {
  const [row] = await getDb()
    .select({ revision: libraries.revision, library: libraries.data })
    .from(libraries)
    .where(eq(libraries.guestId, guestId));
  return row ?? null;
}

/** Save `library` if the stored revision is still `from` (null: nothing stored yet). */
export async function saveLibrary(guestId: string, library: Library, from: string | null): Promise<SaveResult> {
  const db = getDb();
  const revision = randomUUID();
  const values = { data: library, revision, updatedAt: new Date() };

  const saved =
    from === null
      ? await db.insert(libraries).values({ guestId, ...values }).onConflictDoNothing().returning({ revision: libraries.revision })
      : await db
          .update(libraries)
          .set(values)
          .where(and(eq(libraries.guestId, guestId), eq(libraries.revision, from)))
          .returning({ revision: libraries.revision });
  if (saved.length > 0) return { status: "saved", revision };

  const current = await getStoredLibrary(guestId);
  // The row was deleted since: start it again.
  if (!current) return saveLibrary(guestId, library, null);
  return { status: "conflict", ...current };
}

/** Fold one guest's saved lists into another's, then delete the first. For linking two devices. */
export async function moveLibrary(from: string, to: string) {
  const source = await getStoredLibrary(from);
  if (!source) return;
  for (let attempt = 0; attempt < 3; attempt++) {
    const target = await getStoredLibrary(to);
    const merged = target ? mergeLibraries(target.library, source.library) : source.library;
    const result = await saveLibrary(to, merged, target?.revision ?? null);
    if (result.status !== "saved") continue;
    await getDb().delete(libraries).where(eq(libraries.guestId, from));
    return;
  }
  throw new Error("Couldn't merge saved lists: the other device kept saving.");
}
