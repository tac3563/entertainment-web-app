import { describe, expect, it } from "vitest";
import { activeExtras, browseHref, browseKinds, eraRange, MAX_PAGE, parseBrowse, toggleService } from "@/lib/browse";

describe("parseBrowse", () => {
  it("defaults to everything, most popular, page 1", () => {
    expect(parseBrowse({})).toEqual({
      type: "all",
      sort: "popular",
      services: [],
      myServices: [],
      region: null,
      genre: null,
      length: null,
      era: null,
      rating: null,
      page: 1,
    });
  });

  it("ignores values it doesn't know", () => {
    const state = parseBrowse({ type: "podcast", sort: "random", genre: "nope", page: "-3" });
    expect(state).toMatchObject({ type: "all", sort: "popular", genre: null, page: 1 });
  });

  it("opens on your services when the URL doesn't say, and keeps the URL's when it does", () => {
    expect(parseBrowse({}, [337, 8]).services).toEqual([8, 337]);
    expect(parseBrowse({ services: "9,8,8,x" }, [337]).services).toEqual([8, 9]);
    expect(parseBrowse({ services: "any" }, [337]).services).toEqual([]);
  });

  it("caps the page", () => {
    expect(parseBrowse({ page: "999" }).page).toBe(MAX_PAGE);
    expect(parseBrowse({ page: ["3", "4"] }).page).toBe(3);
  });
});

describe("browseHref", () => {
  const base = parseBrowse({});

  it("leaves defaults out of the URL", () => {
    expect(browseHref(base)).toBe("/browse");
  });

  it("round-trips through parseBrowse, keeping commas readable", () => {
    const state = parseBrowse({ type: "movie", sort: "top", services: "337,8", genre: "comedy", era: "1990s", page: "2" });
    const href = browseHref(state, { page: state.page });
    expect(href).toBe("/browse?type=movie&sort=top&services=8,337&genre=comedy&era=1990s&page=2");
    const params = Object.fromEntries(new URL(href, "https://cue.test").searchParams);
    expect(parseBrowse(params)).toEqual(state);
  });

  it("goes back to page 1 when a filter changes", () => {
    const state = parseBrowse({ page: "4" });
    expect(browseHref(state, { genre: "drama" })).toBe("/browse?genre=drama");
  });

  it("spells out 'any service' when you have services but turned them off", () => {
    expect(browseHref(parseBrowse({ services: "any" }, [8]))).toBe("/browse?services=any");
  });
});

describe("browse helpers", () => {
  it("toggles a service on and off", () => {
    const state = parseBrowse({ services: "8" });
    expect(toggleService(state, 337)).toEqual([8, 337]);
    expect(toggleService(state, 8)).toEqual([]);
  });

  it("leaves out a kind the genre doesn't exist for", () => {
    expect(browseKinds({ type: "all", genre: "horror" })).toEqual(["movie"]);
    expect(browseKinds({ type: "all", genre: "reality" })).toEqual(["tv"]);
    expect(browseKinds({ type: "tv", genre: null })).toEqual(["tv"]);
  });

  it("works out era ranges from today's date", () => {
    expect(eraRange("recent", "2026-12-01")).toEqual({ from: "2024-01-01" });
    expect(eraRange("classic", "2026-12-01")).toEqual({ to: "1989-12-31" });
  });

  it("doesn't count length for TV, where runtimes are per episode", () => {
    expect(activeExtras(parseBrowse({ type: "tv", length: "90", era: "2010s" }))).toBe(1);
    expect(activeExtras(parseBrowse({ type: "movie", length: "90", era: "2010s" }))).toBe(2);
  });
});
