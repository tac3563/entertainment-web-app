import { describe, expect, it } from "vitest";
import { spinWinner } from "@/lib/spin";

describe("spinWinner", () => {
  const keys = ["movie-1", "tv-2", "movie-3"];

  it("lands on the same title for everyone, whatever order the matches arrive in", () => {
    expect(spinWinner("room-a", keys)).toBe(spinWinner("room-a", [...keys].reverse()));
    expect(keys).toContain(spinWinner("room-a", keys));
  });

  it("spreads fairly across matches", () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 3000; i++) {
      const winner = spinWinner(`room-${i}`, keys)!;
      counts.set(winner, (counts.get(winner) ?? 0) + 1);
    }
    for (const key of keys) expect(counts.get(key)).toBeGreaterThan(850);
  });

  it("has nothing to land on with no matches", () => {
    expect(spinWinner("room-a", [])).toBeNull();
  });
});
