import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";
import { deleteOldRateLimits, isRateLimited, type RateLimit } from "@/lib/rate-limit";
import { request } from "../../test/request";

const LIMIT: RateLimit = { name: "test", max: 3, windowMs: 60_000 };

async function tries(count: number, cost = 1): Promise<boolean[]> {
  const results: boolean[] = [];
  for (let i = 0; i < count; i++) results.push(await isRateLimited(LIMIT, cost));
  return results;
}

describe("rate limits", () => {
  it("lets a visitor through up to the limit, then refuses them", async () => {
    request.reset("203.0.113.1");
    expect(await tries(5)).toEqual([false, false, false, true, true]);
  });

  it("counts each visitor separately", async () => {
    request.reset("203.0.113.1");
    await tries(3);
    request.reset("203.0.113.2");
    expect(await isRateLimited(LIMIT)).toBe(false);
  });

  it("counts every request at once without losing any", async () => {
    request.reset("203.0.113.1");
    const results = await Promise.all(Array.from({ length: 10 }, () => isRateLimited(LIMIT)));
    expect(results.filter((limited) => !limited)).toHaveLength(LIMIT.max);
  });

  it("weighs a request by its cost", async () => {
    request.reset("203.0.113.1");
    expect(await tries(2, 2)).toEqual([false, true]);
  });

  it("starts counting again in a new window", async () => {
    request.reset("203.0.113.1");
    await tries(4);
    await getDb().update(rateLimits).set({ windowStart: sql`window_start - interval '1 hour'` });
    expect(await isRateLimited(LIMIT)).toBe(false);
  });

  it("lets through a visitor it can't identify", async () => {
    request.reset();
    expect(await tries(5)).toEqual([false, false, false, false, false]);
  });

  it("forgets windows that ended more than a day ago", async () => {
    request.reset("203.0.113.1");
    await tries(1);
    await getDb().update(rateLimits).set({ windowStart: new Date(Date.now() - 2 * 24 * 3_600_000) });
    await deleteOldRateLimits();
    expect(await getDb().select().from(rateLimits).where(eq(rateLimits.count, 1))).toEqual([]);
  });
});
