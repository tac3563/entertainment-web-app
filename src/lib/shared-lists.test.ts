import { describe, expect, it } from "vitest";
import { decodeSegment, encodeList, listHref, listsInUrl, listTitle, MAX_LISTS, MAX_TITLES, parseList, parseLists, parseTitleKey } from "@/lib/shared-lists";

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

  it("builds readable /list links, one path segment per list, that parse back", () => {
    const href = listHref([{ name: "Tom", keys: ["movie-550", "tv-1396"] }, { name: null, keys: ["movie-1"] }]);
    expect(href).toBe("/list/Tom:movie-550,tv-1396/:movie-1");
    expect(listsInUrl(new URL(href, "https://cue.test")).map((list) => list.name)).toEqual(["Tom", null]);
  });

  it("keeps names with spaces and slashes inside their own segment", () => {
    const href = listHref([{ name: "Sam / Alex", keys: ["tv-1"] }]);
    expect(href).toBe("/list/Sam%20%2F%20Alex:tv-1");
    expect(listsInUrl(new URL(href, "https://cue.test"))[0].name).toBe("Sam / Alex");
  });

  it("still reads links from before lists moved into the path", () => {
    const lists = listsInUrl(new URL("https://cue.test/list?l=Tom:movie-550&l=:tv-1"));
    expect(lists.map((list) => list.name)).toEqual(["Tom", null]);
  });

  it("reads a segment with a stray % as it is", () => {
    expect(decodeSegment("100%:movie-1")).toBe("100%:movie-1");
  });

  it("names a list after its owner", () => {
    expect(listTitle("Tom")).toBe("Tom's list");
    expect(listTitle("James")).toBe("James' list");
    expect(listTitle(null)).toBe("A shared list");
  });
});
