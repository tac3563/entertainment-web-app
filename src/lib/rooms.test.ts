import { describe, expect, it } from "vitest";
import { cleanKeys, cleanName, isRoomId, MAX_POOL, rankingResult, sharedServices } from "@/lib/rooms";
import { parseServiceIds } from "@/lib/preferences";

describe("room input", () => {
  it("accepts only 10-character URL-safe room ids", () => {
    expect(isRoomId("aZ09_-aZ09")).toBe(true);
    expect(isRoomId("short")).toBe(false);
    expect(isRoomId("has space!")).toBe(false);
  });

  it("trims names and caps their length, treating blank as none", () => {
    expect(cleanName("  Sam  ")).toBe("Sam");
    expect(cleanName("x".repeat(50))).toHaveLength(30);
    expect(cleanName("   ")).toBeNull();
    expect(cleanName(undefined)).toBeNull();
  });

  it("keeps valid, unique keys in order, up to the pool size", () => {
    expect(cleanKeys(["movie-1", "bad", "tv-2", "movie-1"])).toEqual(["movie-1", "tv-2"]);
    expect(cleanKeys(Array.from({ length: MAX_POOL + 10 }, (_, i) => `movie-${i}`))).toHaveLength(MAX_POOL);
    expect(cleanKeys(["movie-1", "movie-2", "movie-3"], 2)).toEqual(["movie-1", "movie-2"]);
  });
});

describe("parseServiceIds", () => {
  it("keeps unique provider ids, sorted, dropping anything else", () => {
    expect(parseServiceIds("337,8,abc,8,1234567")).toEqual([8, 337]);
    expect(parseServiceIds(undefined)).toEqual([]);
  });
});

describe("sharedServices", () => {
  it("keeps the services every member has", () => {
    expect(sharedServices([[8, 337, 9], [337, 8], [8, 337, 350]])).toEqual([8, 337]);
  });

  it("ignores members who haven't chosen any", () => {
    expect(sharedServices([[8, 337], [], [337]])).toEqual([337]);
    expect(sharedServices([[], []])).toEqual([]);
  });

  it("is empty when nothing is shared", () => {
    expect(sharedServices([[8], [337]])).toEqual([]);
  });
});

describe("rankingResult", () => {
  const matches = ["movie-1", "movie-2", "movie-3"];

  it("waits until everyone has ranked", () => {
    expect(rankingResult("room", [["movie-1"], []], matches, 2)).toEqual({ rankedBy: 1, favourite: null });
  });

  it("adds 3, 2 and 1 points per place and picks the top", () => {
    // movie-2: 2 + 3 = 5, movie-1: 3 + 1 = 4, movie-3: 1 + 2 = 3
    const result = rankingResult("room", [["movie-1", "movie-2", "movie-3"], ["movie-2", "movie-3", "movie-1"]], matches, 2);
    expect(result).toEqual({ rankedBy: 2, favourite: "movie-2" });
  });

  it("ignores titles that are no longer matches", () => {
    expect(rankingResult("room", [["movie-9", "movie-1"], ["movie-9", "movie-3"]], matches, 2).favourite).toBe("movie-1");
  });

  it("settles a tie the same way for everyone", () => {
    const a = rankingResult("room", [["movie-1"], ["movie-2"]], matches, 2).favourite;
    const b = rankingResult("room", [["movie-2"], ["movie-1"]], matches, 2).favourite;
    expect(a).toBe(b);
    expect(["movie-1", "movie-2"]).toContain(a);
  });
});
