import { describe, expect, it } from "vitest";
import * as L from "@/lib/my-lists";
import type { MediaItem } from "@/types/media";

const item = (id: number, kind: "movie" | "tv" = "movie"): MediaItem => ({
  key: `${kind}-${id}`,
  id,
  kind,
  title: `Title ${id}`,
  year: 2000,
  rating: "7.0",
  genre: null,
  overview: "",
  backdropPath: null,
});

const legacy = JSON.stringify({ "movie-1": item(1), "tv-2": item(2, "tv"), junk: { nope: 1 } });

describe("moving the old single watchlist", () => {
  it("becomes the first list, keeping valid titles and their history", () => {
    const library = L.migrateWatchlist(legacy);
    expect(library.lists).toHaveLength(1);
    expect(library.lists[0]).toMatchObject({ name: L.DEFAULT_LIST_NAME, keys: ["movie-1", "tv-2"] });
    expect(library.everSaved["movie-1"]).toBeTypeOf("number");
    expect(library.activeListId).toBe(library.lists[0].id);
  });

  it("starts empty when there's nothing readable", () => {
    expect(L.migrateWatchlist(null).lists[0].keys).toEqual([]);
    expect(L.migrateWatchlist("not json").lists[0].keys).toEqual([]);
  });
});

describe("lists", () => {
  it("makes lists with tidy names, without switching to them", () => {
    const { library, id } = L.createList(L.migrateWatchlist(legacy), "  With   Sam ");
    expect(library.lists[1].name).toBe("With Sam");
    expect(library.activeListId).toBe(library.lists[0].id);
    expect(L.createList(library, "   ").id).toBeNull();
    expect(id).not.toBeNull();
  });

  it("adds to the active list by default, without duplicates", () => {
    const made = L.createList(L.migrateWatchlist(legacy), "Sam");
    let library = L.setActiveList(made.library, made.id!);
    library = L.addToList(library, [item(7), item(7)]);
    expect(L.activeList(library).keys).toEqual(["movie-7"]);
    expect(library.lists[0].keys).toEqual(["movie-1", "tv-2"]);
    expect(L.listsWith(library, "movie-7")).toEqual([made.id]);
  });

  it("removes from one list or every list, keeping the history", () => {
    const made = L.createList(L.migrateWatchlist(legacy), "Sam");
    let library = L.addToList(made.library, [item(1)], made.id!);
    library = L.removeFromList(library, "movie-1", library.lists[0].id);
    expect("movie-1" in library.items).toBe(true);
    library = L.removeFromList(library, "movie-1");
    expect("movie-1" in library.items).toBe(false);
    expect(library.everSaved["movie-1"]).toBeTypeOf("number");
  });

  it("protects the default list, and falls back to it when the active list is deleted", () => {
    const made = L.createList(L.migrateWatchlist(legacy), "Sam");
    const library = L.setActiveList(L.addToList(made.library, [item(3)], made.id!), made.id!);
    expect(L.deleteList(library, library.lists[0].id)).toBe(library);
    const after = L.deleteList(library, made.id!);
    expect(after.lists).toHaveLength(1);
    expect(after.activeListId).toBe(after.lists[0].id);
    expect("movie-3" in after.items).toBe(false);
    expect(after.everSaved["movie-3"]).toBeTypeOf("number");
  });

  it("renames, ignoring blank names", () => {
    const library = L.migrateWatchlist(legacy);
    expect(L.renameList(library, library.lists[0].id, "Me").lists[0].name).toBe("Me");
    expect(L.renameList(library, library.lists[0].id, "  ").lists[0].name).toBe(L.DEFAULT_LIST_NAME);
  });
});

describe("watched, ratings and Not for me", () => {
  it("rates out of 5, which marks a title watched", () => {
    let library = L.rateTitle(L.emptyLibrary(), "tv-2", 4);
    expect(library.watched["tv-2"].rating).toBe(4);
    expect(L.rateTitle(library, "tv-2", 9).watched["tv-2"].rating).toBeNull();
    library = L.setWatched(library, "tv-2", false);
    expect(library.watched["tv-2"]).toBeUndefined();
  });

  it("hides and lets titles back in", () => {
    const hidden = L.markNotForMe(L.emptyLibrary(), "movie-5");
    expect(hidden.notForMe["movie-5"]).toBeTypeOf("number");
    expect(L.allowAgain(hidden, "movie-5").notForMe).toEqual({});
    expect(L.allowAll(L.markNotForMe(hidden, "movie-6")).notForMe).toEqual({});
  });
});

describe("reading stored lists", () => {
  it("round-trips", () => {
    const library = L.rateTitle(L.markNotForMe(L.migrateWatchlist(legacy), "movie-9"), "movie-1", 5);
    expect(L.parseLibrary(JSON.stringify(library))).toEqual(library);
  });

  it("keeps what's still valid from damaged storage", () => {
    const damaged = {
      lists: [{ id: "a", name: "", keys: ["tv-2", "movie-9", 4] }, { id: "a", name: "dupe", keys: [] }, "x"],
      activeListId: "gone",
      items: { "tv-2": item(2, "tv"), bad: {} },
      everSaved: { "tv-2": "no" },
      notForMe: { "movie-6": "x" },
      watched: { a: { at: "x" }, b: { at: 1, rating: 7 } },
    };
    expect(L.parseLibrary(JSON.stringify(damaged))).toEqual({
      lists: [{ id: "a", name: L.DEFAULT_LIST_NAME, keys: ["tv-2"] }],
      activeListId: "a",
      items: { "tv-2": item(2, "tv") },
      everSaved: {},
      notForMe: {},
      watched: { b: { at: 1, rating: null } },
    });
  });

  it("is null for nothing usable", () => {
    expect(L.parseLibrary(null)).toBeNull();
    expect(L.parseLibrary("{")).toBeNull();
    expect(L.parseLibrary(JSON.stringify({ lists: [] }))).toBeNull();
  });
});
