import { describe, expect, it } from "vitest";
import { roomOutcome, yesNeeded, type VoteTally } from "@/lib/room-outcome";

const KEYS = ["movie-1", "movie-2", "movie-3", "movie-4"];

function tally(key: string, yes: number, { vetoed = false, seen = 0 } = {}): VoteTally {
  return { key, yes, vetoed, seen };
}

describe("yes votes needed", () => {
  it("needs everyone under the everyone rule", () => {
    expect(yesNeeded("everyone", 3)).toBe(3);
  });

  it("needs more than half under the majority rule", () => {
    expect(yesNeeded("majority", 2)).toBe(2);
    expect(yesNeeded("majority", 3)).toBe(2);
    expect(yesNeeded("majority", 4)).toBe(3);
  });
});

describe("room outcome", () => {
  it("matches only what everyone said yes to, in deck order", () => {
    const outcome = roomOutcome({
      rule: "everyone",
      keys: KEYS,
      votedByMember: [4, 4],
      tallies: [tally("movie-3", 2), tally("movie-1", 2), tally("movie-2", 1)],
    });
    expect(outcome.matches).toEqual(["movie-1", "movie-3"]);
  });

  it("matches with most of the room under the majority rule", () => {
    const outcome = roomOutcome({ rule: "majority", keys: KEYS, votedByMember: [4, 4, 4], tallies: [tally("movie-1", 2), tally("movie-2", 1)] });
    expect(outcome.matches).toEqual(["movie-1"]);
  });

  it("makes a newcomer vote before an everyone match counts again", () => {
    const outcome = roomOutcome({ rule: "everyone", keys: KEYS, votedByMember: [4, 4, 0], tallies: [tally("movie-1", 2)] });
    expect(outcome.matches).toEqual([]);
  });

  it("never matches a vetoed title, whoever said yes", () => {
    const outcome = roomOutcome({ rule: "majority", keys: KEYS, votedByMember: [4, 4, 4], tallies: [tally("movie-1", 3, { vetoed: true })] });
    expect(outcome.matches).toEqual([]);
  });

  it("matches nothing in a room of one", () => {
    const outcome = roomOutcome({ rule: "everyone", keys: KEYS, votedByMember: [4], tallies: [tally("movie-1", 1)] });
    expect(outcome.matches).toEqual([]);
    expect(outcome.everyoneDone).toBe(false);
  });

  it("is done once every member has voted on every title", () => {
    expect(roomOutcome({ rule: "everyone", keys: KEYS, votedByMember: [4, 3], tallies: [] }).everyoneDone).toBe(false);
    expect(roomOutcome({ rule: "everyone", keys: KEYS, votedByMember: [4, 4], tallies: [] }).everyoneDone).toBe(true);
  });

  it("offers the 3 closest titles when everyone's done and nothing matched, leaving out vetoes and no-shows", () => {
    const outcome = roomOutcome({
      rule: "everyone",
      keys: KEYS,
      votedByMember: [4, 4, 4],
      tallies: [tally("movie-1", 1), tally("movie-2", 2), tally("movie-3", 2, { vetoed: true }), tally("movie-4", 0)],
    });
    expect(outcome.matches).toEqual([]);
    expect(outcome.closest).toEqual(["movie-2", "movie-1"]);
  });

  it("offers no closest titles while people are still voting", () => {
    const outcome = roomOutcome({ rule: "everyone", keys: KEYS, votedByMember: [4, 2], tallies: [tally("movie-1", 1)] });
    expect(outcome.closest).toEqual([]);
  });

  it("counts 'seen it' only for matches", () => {
    const outcome = roomOutcome({
      rule: "everyone",
      keys: KEYS,
      votedByMember: [4, 4],
      tallies: [tally("movie-1", 2, { seen: 1 }), tally("movie-2", 1, { seen: 1 })],
    });
    expect(outcome.seenCounts).toEqual({ "movie-1": 1 });
  });
});
