import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getDb } from "@/db";
import { rankings, roomMembers, rooms, roomTitles, votes } from "@/db/schema";
import { COOKIE_OPTIONS } from "@/lib/preferences";
import { parseTitleKey } from "@/lib/shared-lists";
import { RANK_POINTS, type RoomRanking } from "@/lib/rooms-shared";
import { spinWinner } from "@/lib/spin";

// Decide-together rooms. Anyone with the link can join with just a name. People are anonymous
// guests, known by a random id in a cookie, so one browser is one person in a room.

export type RoomRule = "everyone" | "majority";

/** Rooms last two days: long enough for a weekend, short enough that nothing piles up. */
const ROOM_LIFETIME_MS = 2 * 24 * 60 * 60 * 1000;
/** Titles in one room's pool. */
export const MAX_POOL = 150;
const MAX_NAME = 30;
const GUEST_COOKIE = "cue_guest";

const ROOM_ID = /^[A-Za-z0-9_-]{10}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRoomId(value: string): boolean {
  return ROOM_ID.test(value);
}

/** 10 random URL-safe characters (60 bits): unguessable, so the link is the only way in. */
function newRoomId(): string {
  return randomBytes(8).toString("base64url").slice(0, 10);
}

export function cleanName(value: unknown): string | null {
  const name = String(value ?? "").trim().slice(0, MAX_NAME);
  return name || null;
}

/** Keep valid, unique title keys, in order, up to `limit`. */
export function cleanKeys(values: unknown[], limit = MAX_POOL): string[] {
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const value of values) {
    const title = parseTitleKey(String(value));
    if (title && !seen.has(title.key)) {
      seen.add(title.key);
      keys.push(title.key);
    }
  }
  return keys.slice(0, limit);
}

/** This browser's guest id, or null if it has never joined a room. */
export async function getGuestId(): Promise<string | null> {
  const value = (await cookies()).get(GUEST_COOKIE)?.value;
  return value && UUID.test(value) ? value : null;
}

/** This browser's guest id, made and saved if it's new. Only callable where cookies can be set. */
async function ensureGuestId(): Promise<string> {
  const existing = await getGuestId();
  if (existing) return existing;
  const id = randomUUID();
  (await cookies()).set(GUEST_COOKIE, id, COOKIE_OPTIONS);
  return id;
}

/** Start a room with a pool of titles. The creator joins it straight away. Returns its id. */
export async function createRoom(input: { name: string; rule: RoomRule; keys: string[]; services: number[] }): Promise<string> {
  const db = getDb();
  const guestId = await ensureGuestId();
  const id = newRoomId();

  await db.transaction(async (tx) => {
    // Tidy up as we go, instead of a scheduled job: expired rooms (and their votes) go.
    await tx.delete(rooms).where(lt(rooms.expiresAt, new Date()));
    await tx.insert(rooms).values({ id, rule: input.rule, expiresAt: new Date(Date.now() + ROOM_LIFETIME_MS) });
    const [member] = await tx
      .insert(roomMembers)
      .values({ roomId: id, guestId, name: input.name, services: input.services })
      .returning({ id: roomMembers.id });
    if (input.keys.length > 0) {
      await tx
        .insert(roomTitles)
        .values(input.keys.map((key, position) => ({ roomId: id, key, position, addedBy: member.id })));
    }
  });

  return id;
}

/**
 * Join a room (or rename yourself if you're already in it), adding your own titles to the end of
 * the pool. Titles already in the pool are skipped. Returns false if the room is gone.
 */
export async function joinRoom(roomId: string, input: { name: string; keys: string[]; services: number[] }): Promise<boolean> {
  const db = getDb();
  const room = await findRoom(roomId);
  if (!room || room.expired) return false;
  const guestId = await ensureGuestId();

  await db.transaction(async (tx) => {
    const [member] = await tx
      .insert(roomMembers)
      .values({ roomId, guestId, name: input.name, services: input.services })
      .onConflictDoUpdate({
        target: [roomMembers.roomId, roomMembers.guestId],
        set: { name: input.name, services: input.services },
      })
      .returning({ id: roomMembers.id });
    await appendToPool(tx, roomId, member.id, input.keys);
  });
  return true;
}

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/** Add titles to the end of a room's pool, up to its size limit, skipping ones already in it. Returns how many went in. */
async function appendToPool(tx: Transaction, roomId: string, memberId: string, keys: string[]): Promise<number> {
  const existing = await tx.select({ key: roomTitles.key }).from(roomTitles).where(eq(roomTitles.roomId, roomId));
  const have = new Set(existing.map((t: { key: string }) => t.key));
  const fresh = keys.filter((key) => !have.has(key)).slice(0, Math.max(0, MAX_POOL - existing.length));
  if (fresh.length > 0) {
    await tx
      .insert(roomTitles)
      .values(fresh.map((key, i) => ({ roomId, key, position: existing.length + i, addedBy: memberId })))
      .onConflictDoNothing();
  }
  return fresh.length;
}

/** Add titles to a room's pool as you. Returns how many went in, or null if you can't add here. */
export async function addToPool(roomId: string, keys: string[]): Promise<number | null> {
  const view = await getRoom(roomId);
  if (view.status !== "open" || !view.you) return null;
  const memberId = view.you;
  return getDb().transaction((tx) => appendToPool(tx, roomId, memberId, cleanKeys(keys)));
}

async function findRoom(roomId: string) {
  if (!isRoomId(roomId)) return null;
  const [room] = await getDb().select().from(rooms).where(eq(rooms.id, roomId));
  return room ? { ...room, expired: room.expiresAt.getTime() < Date.now() } : null;
}

export type RoomMember = { id: string; name: string; voted: number; isYou: boolean; hasServices: boolean };

export type RoomView =
  | { status: "missing" }
  | { status: "expired" }
  | {
      status: "open";
      id: string;
      rule: RoomRule;
      expiresAt: Date;
      members: RoomMember[];
      /** Title keys in deck order. */
      keys: string[];
      /**
       * Streaming services every member who's chosen services has (TMDb provider ids). Members with
       * none chosen aren't counted, so one newcomer doesn't empty it.
       */
      sharedServices: number[];
      /** Your member id, or null if this browser hasn't joined. */
      you: string | null;
      /** Keys you've voted on, and how. */
      yourVotes: Record<string, boolean>;
      /** The title you've vetoed, if any. Everyone gets one veto per room. */
      yourVeto: string | null;
      /** Keys that count as a match under the room's rule. */
      matches: string[];
      /** For matches: how many said "Seen it, would rewatch". A count, never who. */
      seenCounts: Record<string, number>;
      ranking: RoomRanking;
      /** True once every member has voted on every title. */
      everyoneDone: boolean;
      /**
       * With no matches once everyone's done: the titles with the most yes votes (up to 3), so
       * there's still something to pick from. Counts only, never who voted.
       */
      closest: string[];
    };

/**
 * Sum everyone's top 3 into points (3, 2, 1), counting only titles that are still matches. The
 * favourite shows once every member has ranked, so an early ranking doesn't decide it.
 */
export function rankingResult(seed: string, byMember: string[][], matches: string[], members: number): Omit<RoomRanking, "yours"> {
  const ranked = byMember.filter((keys) => keys.length > 0);
  if (ranked.length < members || members < 2) return { rankedBy: ranked.length, favourite: null };
  const points = new Map<string, number>();
  for (const keys of ranked) {
    keys.slice(0, RANK_POINTS.length).forEach((key, i) => {
      if (matches.includes(key)) points.set(key, (points.get(key) ?? 0) + RANK_POINTS[i]);
    });
  }
  const best = Math.max(0, ...points.values());
  const top = [...points].filter(([, score]) => score === best && best > 0).map(([key]) => key);
  return { rankedBy: ranked.length, favourite: spinWinner(seed, top) };
}

/** The services in every non-empty set: what the whole group can watch. */
export function sharedServices(sets: number[][]): number[] {
  const chosen = sets.filter((set) => set.length > 0);
  if (chosen.length === 0) return [];
  return [...new Set(chosen[0])].filter((id) => chosen.every((set) => set.includes(id))).sort((a, b) => a - b);
}

/** Everything one person needs to see a room. Other people's votes are only ever counted, never sent. */
export async function getRoom(roomId: string): Promise<RoomView> {
  const room = await findRoom(roomId);
  if (!room) return { status: "missing" };
  if (room.expired) return { status: "expired" };

  const db = getDb();
  const guestId = await getGuestId();
  const [members, titles, tallies] = await Promise.all([
    db
      .select({
        id: roomMembers.id,
        name: roomMembers.name,
        guestId: roomMembers.guestId,
        services: roomMembers.services,
        voted: sql<number>`(select count(*) from ${votes} where ${votes.memberId} = ${roomMembers.id})::int`,
      })
      .from(roomMembers)
      .where(eq(roomMembers.roomId, roomId))
      .orderBy(asc(roomMembers.joinedAt)),
    db
      .select({ key: roomTitles.key })
      .from(roomTitles)
      .where(eq(roomTitles.roomId, roomId))
      .orderBy(asc(roomTitles.position)),
    db
      .select({
        key: votes.key,
        yes: sql<number>`count(*) filter (where ${votes.yes})::int`,
        vetoed: sql<boolean>`bool_or(${votes.veto})`,
        seen: sql<number>`count(*) filter (where ${votes.seen})::int`,
      })
      .from(votes)
      .where(eq(votes.roomId, roomId))
      .groupBy(votes.key),
  ]);

  const ranks = await db
    .select({ memberId: rankings.memberId, key: rankings.key, rank: rankings.rank })
    .from(rankings)
    .where(eq(rankings.roomId, roomId))
    .orderBy(asc(rankings.rank));
  const you = members.find((m) => guestId !== null && m.guestId === guestId)?.id ?? null;
  const yours = you
    ? await db
        .select({ key: votes.key, yes: votes.yes, veto: votes.veto })
        .from(votes)
        .where(and(eq(votes.roomId, roomId), eq(votes.memberId, you)))
    : [];
  const yourVotes = Object.fromEntries(yours.map((v: { key: string; yes: boolean }) => [v.key, v.yes]));
  const yourVeto = yours.find((v: { veto: boolean }) => v.veto)?.key ?? null;

  // Everyone: every member said yes, so a newcomer has to vote before it counts again.
  // Majority: more than half the members said yes.
  const needed = room.rule === "everyone" ? members.length : Math.floor(members.length / 2) + 1;
  const yesByKey = new Map(tallies.map((t) => [t.key, t.yes]));
  // Someone vetoed it, so it's out, whoever said yes. Who vetoed it is never shown.
  const vetoed = new Set(tallies.filter((t: { vetoed: boolean }) => t.vetoed).map((t: { key: string }) => t.key));
  const keys: string[] = titles.map((t: { key: string }) => t.key);
  // A room of one has no one to agree with, so nothing matches yet.
  const matches =
    members.length < 2 ? [] : keys.filter((key) => !vetoed.has(key) && (yesByKey.get(key) ?? 0) >= needed);
  const everyoneDone = members.length >= 2 && members.every((m: { voted: number }) => m.voted >= keys.length);
  const closest =
    everyoneDone && matches.length === 0
      ? keys
          .filter((key) => !vetoed.has(key) && (yesByKey.get(key) ?? 0) > 0)
          .sort((a, b) => (yesByKey.get(b) ?? 0) - (yesByKey.get(a) ?? 0))
          .slice(0, 3)
      : [];

  return {
    status: "open",
    id: room.id,
    rule: room.rule,
    expiresAt: room.expiresAt,
    members: members.map((m: { id: string; name: string; voted: number; services: number[] }) => ({
      id: m.id,
      name: m.name,
      voted: m.voted,
      isYou: m.id === you,
      hasServices: m.services.length > 0,
    })),
    keys,
    sharedServices: sharedServices(members.map((m: { services: number[] }) => m.services)),
    you,
    yourVotes,
    yourVeto,
    matches,
    ranking: {
      yours: ranks.filter((r: { memberId: string }) => r.memberId === you).map((r: { key: string }) => r.key),
      ...rankingResult(
        room.id,
        members.map((m: { id: string }) => ranks.filter((r: { memberId: string }) => r.memberId === m.id).map((r: { key: string }) => r.key)),
        matches,
        members.length,
      ),
    },
    seenCounts: Object.fromEntries(
      tallies.filter((t: { key: string; seen: number }) => t.seen > 0 && matches.includes(t.key)).map((t: { key: string; seen: number }) => [t.key, t.seen]),
    ),
    everyoneDone,
    closest,
  };
}

export type VoteChoice = "yes" | "no" | "veto" | "seen";

/**
 * Record or change your vote on one title. A veto is a no that stops the title matching for anyone;
 * you have one per room, so vetoing another title moves it. Returns false if you can't vote here.
 */
export async function castVote(roomId: string, key: string, choice: VoteChoice): Promise<boolean> {
  const view = await getRoom(roomId);
  if (view.status !== "open" || !view.you || !view.keys.includes(key)) return false;
  const memberId = view.you;
  // "Seen it, would rewatch" is a yes that also counts towards "some of you have seen it".
  const yes = choice === "yes" || choice === "seen";
  const seen = choice === "seen";
  const veto = choice === "veto";

  await getDb().transaction(async (tx) => {
    if (veto) await tx.update(votes).set({ veto: false }).where(and(eq(votes.memberId, memberId), eq(votes.veto, true)));
    await tx
      .insert(votes)
      .values({ roomId, memberId, key, yes, veto, seen })
      .onConflictDoUpdate({ target: [votes.memberId, votes.key], set: { yes, veto, seen, votedAt: new Date() } });
  });
  return true;
}

export type MyRoom = {
  id: string;
  /** Everyone's names, in the order they joined. */
  names: string[];
  titles: number;
  /** How many you've voted on. */
  voted: number;
  /** Hours until the room closes, at least 1. */
  hoursLeft: number;
};

/**
 * Open rooms this browser has joined, newest first. No guest cookie means no rooms, and no query:
 * most visitors have never joined one, so this costs them nothing.
 */
export async function getMyRooms(limit = 10): Promise<MyRoom[]> {
  const guestId = await getGuestId();
  if (!guestId) return [];
  // Cookies can be read during a prefetch, but the current time only at request time.
  await connection();

  const rows = await getDb()
    .select({
      id: rooms.id,
      expiresAt: rooms.expiresAt,
      names: sql<string[]>`(select array_agg(m.name order by m.joined_at) from ${roomMembers} m where m.room_id = ${rooms.id})`,
      titles: sql<number>`(select count(*) from ${roomTitles} t where t.room_id = ${rooms.id})::int`,
      voted: sql<number>`(select count(*) from ${votes} v where v.member_id = ${roomMembers.id})::int`,
    })
    .from(roomMembers)
    .innerJoin(rooms, eq(rooms.id, roomMembers.roomId))
    .where(and(eq(roomMembers.guestId, guestId), gt(rooms.expiresAt, new Date())))
    .orderBy(desc(roomMembers.joinedAt))
    .limit(limit);

  const now = Date.now();
  return rows.map((row: { id: string; expiresAt: Date; names: string[] | null; titles: number; voted: number }) => ({
    id: row.id,
    names: row.names ?? [],
    titles: row.titles,
    voted: row.voted,
    hoursLeft: Math.max(1, Math.round((row.expiresAt.getTime() - now) / 3_600_000)),
  }));
}

/** Replace your top 3 in a room with `keys` (favourite first), keeping only current matches. */
export async function setRanking(roomId: string, keys: string[]): Promise<boolean> {
  const view = await getRoom(roomId);
  if (view.status !== "open" || !view.you) return false;
  const memberId = view.you;
  const ranked = [...new Set(keys)].filter((key) => view.matches.includes(key)).slice(0, RANK_POINTS.length);
  await getDb().transaction(async (tx) => {
    await tx.delete(rankings).where(eq(rankings.memberId, memberId));
    if (ranked.length > 0) {
      await tx.insert(rankings).values(ranked.map((key, i) => ({ roomId, memberId, key, rank: i + 1 })));
    }
  });
  return true;
}
