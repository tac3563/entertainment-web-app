// What a room's votes add up to: its matches, whether everyone's finished, and the closest titles
// when nothing matched. Pure, so the rules are tested without a database (see rooms.ts for the queries).

export type RoomRule = "everyone" | "majority";

/** One title's votes, counted. Who voted is never part of it. */
export type VoteTally = { key: string; yes: number; vetoed: boolean; seen: number };

export type RoomOutcome = {
  /** Keys that count as a match under the room's rule, in deck order. */
  matches: string[];
  /** True once every member has voted on every title. */
  everyoneDone: boolean;
  /** With no matches once everyone's done: up to 3 titles with the most yes votes, most first. */
  closest: string[];
  /** For matches: how many said "Seen it, would rewatch". */
  seenCounts: Record<string, number>;
};

type RoomVotes = {
  rule: RoomRule;
  /** Title keys in deck order. */
  keys: string[];
  /** How many titles each member has voted on. */
  votedByMember: number[];
  tallies: VoteTally[];
};

/** How many yes votes a title needs: everyone's, or more than half. */
export function yesNeeded(rule: RoomRule, members: number): number {
  return rule === "everyone" ? members : Math.floor(members / 2) + 1;
}

export function roomOutcome({ rule, keys, votedByMember, tallies }: RoomVotes): RoomOutcome {
  const members = votedByMember.length;
  const needed = yesNeeded(rule, members);
  const yesByKey = new Map(tallies.map((tally) => [tally.key, tally.yes]));
  const yes = (key: string) => yesByKey.get(key) ?? 0;
  // Someone vetoed it, so it's out, whoever said yes.
  const vetoed = new Set(tallies.filter((tally) => tally.vetoed).map((tally) => tally.key));

  // A room of one has no one to agree with, so nothing matches yet.
  const matches = members < 2 ? [] : keys.filter((key) => !vetoed.has(key) && yes(key) >= needed);
  const everyoneDone = members >= 2 && votedByMember.every((voted) => voted >= keys.length);
  const closest =
    everyoneDone && matches.length === 0
      ? keys
          .filter((key) => !vetoed.has(key) && yes(key) > 0)
          .sort((a, b) => yes(b) - yes(a))
          .slice(0, 3)
      : [];
  const seenCounts = Object.fromEntries(
    tallies.filter((tally) => tally.seen > 0 && matches.includes(tally.key)).map((tally) => [tally.key, tally.seen]),
  );

  return { matches, everyoneDone, closest, seenCounts };
}
