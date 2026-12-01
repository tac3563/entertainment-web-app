import { describe, expect, it } from "vitest";
import { encodeList, listHref, listTitle, MAX_LISTS, MAX_TITLES, parseList, parseLists, parseTitleKey } from "@/lib/shared-lists";

describe("parseTitleKey", () => {
  it("reads movie and TV keys", () => {
    expect(parseTitleKey("movie-550")).toEqual({ key: "movie-550", kind: "movie", id: 550 });
    expect(parseTitleKey("tv-1396")).toEqual({ key: "tv-1396", kind: "tv", id: 1396 });
  });

  it("rejects anything else", () => {
    for (const key of ["person-1", "movie-", "movie-abc", "movie-12345678901", " movie-1"]) {
      expect(parseTitleKey(key)).toBeNull();
    }
  });
});

describe("parseList", () => {
  it("reads a name and keys, dropping bad and repeated keys", () => {
    expect(parseList("Tom:movie-550,nope,tv-1396,movie-550")).toEqual({
      name: "Tom",
      titles: [
        { key: "movie-550", kind: "movie", id: 550 },
        { key: "tv-1396", kind: "tv", id: 1396 },
      ],
    });
  });

  it("allows no name, and a name with colons in it", () => {
    expect(parseList("movie-1")?.name).toBeNull();
    expect(parseList("Mum: Dad:movie-1")?.name).toBe("Mum: Dad");
  });

  it("is null when nothing readable is left", () => {
    expect(parseList("Tom:")).toBeNull();
  });

  it("caps titles per list and lists per page", () => {
    const keys = Array.from({ length: MAX_TITLES + 5 }, (_, i) => `movie-${i + 1}`).join(",");
    expect(parseList(keys)?.titles).toHaveLength(MAX_TITLES);
    expect(parseLists(Array.from({ length: MAX_LISTS + 2 }, () => "movie-1"))).toHaveLength(MAX_LISTS);
  });
});

describe("links and names", () => {
  it("strips colons from names so the link still parses", () => {
    expect(encodeList("A:B", ["movie-1"])).toBe("AB:movie-1");
  });

  it("builds readable /list links that parse back", () => {
    const href = listHref([{ name: "Tom", keys: ["movie-550", "tv-1396"] }, { name: null, keys: ["movie-1"] }]);
    expect(href).toBe("/list?l=Tom:movie-550,tv-1396&l=:movie-1");
    const values = new URL(href, "https://cue.test").searchParams.getAll("l");
    expect(parseLists(values).map((list) => list.name)).toEqual(["Tom", null]);
  });

  it("names a list after its owner", () => {
    expect(listTitle("Tom")).toBe("Tom's list");
    expect(listTitle("James")).toBe("James' list");
    expect(listTitle(null)).toBe("A shared list");
  });
});
