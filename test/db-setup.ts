import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";
import { request } from "./request";

// Database tests run against a throwaway Postgres named by TEST_DATABASE_URL (CI starts one as a
// service), never the app's own DATABASE_URL, since every test empties the tables.

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Set TEST_DATABASE_URL to an empty Postgres database to run the database tests.");
process.env.DATABASE_URL = url;

vi.mock("next/headers", () => import("./request"));
// The real one waits for a request; tests are always "at request time".
vi.mock("next/server", () => ({ connection: async () => {} }));

const { getDb } = await import("@/db");

beforeAll(async () => {
  await migrate(getDb(), { migrationsFolder: "drizzle" });
});

beforeEach(async () => {
  request.reset();
  await getDb().execute(
    sql`truncate rooms, room_members, room_titles, votes, rankings, libraries, device_links, rate_limits cascade`,
  );
});

afterAll(async () => {
  await globalThis.cueDbPool?.end();
  globalThis.cueDbPool = undefined;
});
