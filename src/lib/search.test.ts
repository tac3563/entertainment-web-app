import { describe, expect, it } from "vitest";
import { MAX_PAGE } from "@/lib/browse";
import { parseSearch, searchHref } from "@/lib/search";

describe("search URL state", () => {
  it("reads the query, type, services and page", () => {
    expect(parseSearch({ q: "  dune ", type: "movie", services: "337,8,8,x", page: "3" })).toEqual({
      q: "dune",
      type: "movie",
      services: [8, 337],
      page: 3,
    });
  });

  it("defaults, and caps the page", () => {
    expect(parseSearch({})).toEqual({ q: "", type: "all", services: [], page: 1 });
    expect(parseSearch({ q: "x", page: "999" }).page).toBe(MAX_PAGE);
  });

  it("builds links that round-trip, going back to page 1 when a filter changes", () => {
    const state = parseSearch({ q: "star wars", type: "tv", services: "8", page: "2" });
    expect(searchHref(state, { page: 2 })).toBe("/search?q=star+wars&type=tv&services=8&page=2");
    expect(searchHref(state, { type: "movie" })).toBe("/search?q=star+wars&type=movie&services=8");
    const params = Object.fromEntries(new URL(searchHref(state, { page: 2 }), "https://cue.test").searchParams);
    expect(parseSearch(params)).toEqual(state);
  });
});
