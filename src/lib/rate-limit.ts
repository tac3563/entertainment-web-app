import "server-only";
import { createHash } from "node:crypto";
import { isIPv6 } from "node:net";
import { lt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";

// Limits on what one visitor can do in a window of time, so nobody can fill the database or use up
// TMDb's rate limit for everyone. There are no accounts and guest ids are free to make, so visitors
// are counted by IP. Kept in Postgres, which rooms and lists already use, rather than a new service.

export type RateLimit = { name: string; max: number; windowMs: number };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Generous for people, tight for scripts. A visitor over one is refused until its window ends. */
export const LIMITS = {
  /** Background list saves: one per burst of changes, a second or so apart at most. */
  librarySave: { name: "library-save", max: 120, windowMs: 10 * MINUTE },
  /** First saves, which each add a row: a new browser, or one that cleared its storage. */
  libraryCreate: { name: "library-create", max: 10, windowMs: HOUR },
  roomCreate: { name: "room-create", max: 10, windowMs: HOUR },
  roomJoin: { name: "room-join", max: 30, windowMs: HOUR },
  /** A room holds up to 150 titles, so a few rooms' worth. */
  vote: { name: "vote", max: 600, windowMs: 10 * MINUTE },
  /** Ranking and adding titles to a room. */
  roomChange: { name: "room-change", max: 60, windowMs: 10 * MINUTE },
  deviceLinkCreate: { name: "device-link-create", max: 10, windowMs: HOUR },
  deviceLinkRedeem: { name: "device-link-redeem", max: 20, windowMs: HOUR },
  /** Counted in titles looked up, not requests: each one can be a TMDb call. */
  streamingLookups: { name: "streaming-lookups", max: 4000, windowMs: 10 * MINUTE },
} satisfies Record<string, RateLimit>;

/** What a person sees when they hit a limit. */
export const RATE_LIMITED = "You're going a bit fast. Wait a few minutes, then try again.";

/** This machine: `next start` and `next dev` forward it for every local request. */
const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;

/**
 * Who the visitor is, for counting: their IP, with IPv6 cut to its /64 since one connection is
 * usually handed a whole /64. Hashed, so no IP is ever stored. Null when there's no IP, or it's this
 * machine (local runs and tests), which no real visitor comes from.
 */
export function visitorKey(requestHeaders: Pick<Headers, "get">): string | null {
  const ip = (requestHeaders.get("x-real-ip") ?? requestHeaders.get("x-forwarded-for")?.split(",")[0])?.trim();
  if (!ip || LOOPBACK.test(ip)) return null;
  return createHash("sha256").update(networkOf(ip)).digest("hex").slice(0, 32);
}

/** An IPv6 address's first four groups (its /64), or any other address as it is. */
export function networkOf(ip: string): string {
  if (!isIPv6(ip)) return ip;
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...front, ...Array(8 - front.length - back.length).fill("0"), ...back] : front;
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":");
}

/** The start of the fixed window that `now` falls in. */
export function windowStart(now: number, windowMs: number): Date {
  return new Date(Math.floor(now / windowMs) * windowMs);
}

/**
 * Count `cost` uses of `limit` by this visitor, and say whether that takes them over it. Lets
 * things through when the visitor can't be identified or the count can't be kept (no database),
 * since a limit that blocks everyone would be worse than none.
 */
export async function isRateLimited(limit: RateLimit, cost = 1): Promise<boolean> {
  // A fork without a database has no rooms or saved lists to protect.
  if (!process.env.DATABASE_URL) return false;
  const visitor = visitorKey(await headers());
  if (!visitor) return false;
  const start = windowStart(Date.now(), limit.windowMs);

  try {
    // One statement, so two requests at once can't both read the old count.
    const [row] = await getDb()
      .insert(rateLimits)
      .values({ key: `${limit.name}:${visitor}`, windowStart: start, count: cost })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${rateLimits.windowStart} = excluded.window_start then ${rateLimits.count} + ${cost} else ${cost} end`,
          windowStart: sql`excluded.window_start`,
        },
      })
      .returning({ count: rateLimits.count });
    return row.count > limit.max;
  } catch (error) {
    console.error(`Couldn't check the ${limit.name} rate limit:`, error);
    return false;
  }
}

/** Forget windows that ended long ago. Run now and then, e.g. when tidying up expired rooms. */
export async function deleteOldRateLimits() {
  try {
    await getDb()
      .delete(rateLimits)
      .where(lt(rateLimits.windowStart, new Date(Date.now() - 24 * HOUR)));
  } catch (error) {
    // Only housekeeping: never fail what called it.
    console.error("Couldn't clear old rate limits:", error);
  }
}
