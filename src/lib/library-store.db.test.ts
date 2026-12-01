import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getStoredLibrary, moveLibrary, saveLibrary } from "@/lib/library-store";
import { keysOf, libraryWith } from "../../test/fixtures";

describe("saving lists", () => {
  it("saves a first copy, then refuses another first copy and hands back what's stored", async () => {
    const guest = randomUUID();
    const first = await saveLibrary(guest, libraryWith(1), null);
    expect(first.status).toBe("saved");

    const second = await saveLibrary(guest, libraryWith(2), null);
    expect(second.status).toBe("conflict");
    if (second.status !== "conflict") return;
    expect(keysOf(second.library)).toEqual(["movie-1"]);
  });

  it("saves over the revision it started from, and refuses a stale one", async () => {
    const guest = randomUUID();
    const first = await saveLibrary(guest, libraryWith(1), null);
    if (first.status !== "saved") throw new Error("first save failed");

    const fromCurrent = await saveLibrary(guest, libraryWith(1, 2), first.revision);
    expect(fromCurrent.status).toBe("saved");

    // Another device saved in between: this one started from the old revision.
    const stale = await saveLibrary(guest, libraryWith(3), first.revision);
    expect(stale.status).toBe("conflict");
    if (stale.status !== "conflict") return;
    expect(keysOf(stale.library)).toEqual(["movie-1", "movie-2"]);
    expect(stale.revision).not.toBe(first.revision);
  });

  it("starts again when the stored copy was deleted since", async () => {
    const guest = randomUUID();
    const result = await saveLibrary(guest, libraryWith(1), randomUUID());
    expect(result.status).toBe("saved");
    expect(keysOf((await getStoredLibrary(guest))!.library)).toEqual(["movie-1"]);
  });
});

describe("moving lists between guests", () => {
  it("merges one guest's lists into another's and deletes the first", async () => {
    const [from, to] = [randomUUID(), randomUUID()];
    await saveLibrary(from, libraryWith(1, 2), null);
    await saveLibrary(to, libraryWith(2, 3), null);

    await moveLibrary(from, to);

    expect(keysOf((await getStoredLibrary(to))!.library)).toEqual(["movie-1", "movie-2", "movie-3"]);
    expect(await getStoredLibrary(from)).toBeNull();
  });

  it("copies the lists over when the other guest has none yet", async () => {
    const [from, to] = [randomUUID(), randomUUID()];
    await saveLibrary(from, libraryWith(1), null);
    await moveLibrary(from, to);
    expect(keysOf((await getStoredLibrary(to))!.library)).toEqual(["movie-1"]);
  });
});
