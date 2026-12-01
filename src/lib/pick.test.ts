import { describe, expect, it } from "vitest";
import { MOODS, parsePick, pickHref, pickKinds } from "@/lib/pick";

const mood = (id: string) => MOODS.find((m) => m.id === id)!;

describe("pick URL state", () => {
  it("reads a mood and type, ignoring unknown values", () => {
    expect(parsePick({ mood: "light", type: "movie" })).toEqual({ mood: "light", type: "movie" });
    expect(parsePick({ mood: "sleepy", type: "podcast" })).toEqual({ mood: null, type: "all" });
  });

  it("builds short links that parse back", () => {
    expect(pickHref({ mood: null, type: "all" })).toBe("/pick");
    const href = pickHref({ mood: null, type: "all" }, { mood: "scary", type: "movie" });
    expect(href).toBe("/pick?mood=scary&type=movie");
    expect(parsePick(Object.fromEntries(new URL(href, "https://cue.test").searchParams))).toEqual({ mood: "scary", type: "movie" });
  });
});

describe("pickKinds", () => {
  it("leaves out a kind the mood has no genres for", () => {
    expect(pickKinds(mood("scary"), "all")).toEqual(["movie"]);
    expect(pickKinds(mood("scary"), "tv")).toEqual([]);
  });

  it("allows both for Surprise me, which has no genres", () => {
    expect(pickKinds(mood("any"), "all")).toEqual(["movie", "tv"]);
    expect(pickKinds(mood("any"), "tv")).toEqual(["tv"]);
  });
});
