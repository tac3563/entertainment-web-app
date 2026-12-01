import { describe, expect, it } from "vitest";
import { canonicalJson, mergeLibraries, sameLibrary } from "@/lib/library-merge";
import * as L from "@/lib/my-lists";
import type { MediaItem } from "@/types/media";

const item = (id: number): MediaItem => ({
  key: `movie-${id}`,
  id,
  kind: "movie",
  title: `Title ${id}`,
  year: 2000,
  rating: "7.0",
  genre: null,
  overview: "",
  backdropPath: null,
});

const keysOf = (library: L.Library, listId = "default") => L.findList(library, listId)?.keys;

/** A library both sides agreed on: titles 1 and 2 on the default list. */
const base = L.addToList(L.emptyLibrary(), [item(1), item(2)]);

describe("merging two copies of a library", () => {
  it("keeps titles added on both sides, server's first", () => {
    const server = L.addToList(base, [item(3)]);
    const local = L.addToList(base, [item(4)]);
    expect(keysOf(mergeLibraries(server, local, base))).toEqual(["movie-1", "movie-2", "movie-3", "movie-4"]);
  });

  it("keeps a removal made on either side", () => {
    const server = L.removeFromList(base, "movie-1");
    const local = L.removeFromList(base, "movie-2");
    const merged = mergeLibraries(server, local, base);
    expect(keysOf(merged)).toEqual([]);
    expect(merged.items).toEqual({});
  });

  it("doesn't bring back a title removed elsewhere when this side didn't touch it", () => {
    const server = L.removeFromList(base, "movie-1");
    const local = L.addToList(base, [item(3)]);
    expect(keysOf(mergeLibraries(server, local, base))).toEqual(["movie-2", "movie-3"]);
  });

  it("keeps a title's details when one side removed it and the other moved it to another list", () => {
    const withList = L.createList(base, "Family");
    const familyId = withList.id ?? "";
    const server = L.addToList(withList.library, [item(1)], familyId);
    const local = L.removeFromList(withList.library, "movie-1");
    const merged = mergeLibraries(server, local, withList.library);
    expect(keysOf(merged, familyId)).toEqual(["movie-1"]);
    expect(merged.items["movie-1"]).toEqual(item(1));
  });

  it("keeps lists made on each side and drops one deleted on either", () => {
    const shared = L.createList(base, "Old");
    const server = L.createList(L.deleteList(shared.library, shared.id ?? ""), "From phone");
    const local = L.createList(shared.library, "From laptop");
    const names = mergeLibraries(server.library, local.library, shared.library).lists.map((list) => list.name);
    expect(names).toEqual([L.DEFAULT_LIST_NAME, "From phone", "From laptop"]);
  });

  it("takes a rename from this side over the server's old name", () => {
    const local = L.renameList(base, "default", "Tonight");
    expect(mergeLibraries(base, local, base).lists[0].name).toBe("Tonight");
  });

  it("merges watched, ratings and Not for me per title", () => {
    const server = L.rateTitle(L.markNotForMe(base, "movie-9"), "movie-1", 4);
    const local = L.setWatched(L.allowAgain(L.markNotForMe(base, "movie-8"), "movie-8"), "movie-2", true);
    const merged = mergeLibraries(server, local, base);
    expect(merged.watched["movie-1"].rating).toBe(4);
    expect(merged.watched["movie-2"]).toBeDefined();
    expect(Object.keys(merged.notForMe)).toEqual(["movie-9"]);
  });

  it("keeps the earliest time a title was first saved", () => {
    const server = { ...base, everSaved: { "movie-1": 50 } };
    const local = { ...base, everSaved: { "movie-1": 10, "movie-7": 70 } };
    expect(mergeLibraries(server, local, base).everSaved).toEqual({ "movie-1": 10, "movie-7": 70 });
  });

  it("with no shared history, keeps everything from both", () => {
    const server = L.addToList(L.emptyLibrary(), [item(1)]);
    const local = L.addToList(L.emptyLibrary(), [item(2)]);
    expect(keysOf(mergeLibraries(server, local))).toEqual(["movie-1", "movie-2"]);
  });

  it("falls back to the default list when the active one was deleted elsewhere", () => {
    const shared = L.createList(base, "Gone");
    const local = L.setActiveList(shared.library, shared.id ?? "");
    const server = L.deleteList(shared.library, shared.id ?? "");
    expect(mergeLibraries(server, local, shared.library).activeListId).toBe("default");
  });
});

describe("comparing libraries", () => {
  it("ignores the order object keys come back in", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
    expect(sameLibrary(base, JSON.parse(canonicalJson(base)))).toBe(true);
  });
});
