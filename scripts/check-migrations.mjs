// Runs before `next build` (npm's prebuild). On a Vercel production build, stops the deploy when the
// database still has migrations to apply, so a merge can't ship code that needs tables that aren't
// there yet. It only checks: migrating in the build would also run on preview deploys, against
// whichever database they use. Other builds (CI, local, previews) skip it.

import { readFile } from "node:fs/promises";
import pg from "pg";

if (process.env.VERCEL_ENV !== "production") {
  console.log("Migration check: skipped (not a Vercel production build).");
  process.exit(0);
}

const url = process.env.DATABASE_URL;
if (!url) {
  // A deploy without a database runs without rooms or saved lists, which the app supports.
  console.warn("Migration check: skipped, DATABASE_URL isn't set.");
  process.exit(0);
}

const journal = JSON.parse(await readFile(new URL("../drizzle/meta/_journal.json", import.meta.url), "utf8"));
const client = new pg.Client({ connectionString: url });
await client.connect();

let lastApplied = 0;
try {
  // The same rule Drizzle's migrator uses: anything newer than the last recorded migration is pending.
  const { rows } = await client.query("select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1");
  lastApplied = rows.length > 0 ? Number(rows[0].created_at) : 0;
} catch (error) {
  // 42P01: the table doesn't exist, so nothing has been applied yet.
  if (error.code !== "42P01" && error.code !== "3F000") throw error;
} finally {
  await client.end();
}

const pending = journal.entries.filter((entry) => entry.when > lastApplied).map((entry) => entry.tag);
if (pending.length > 0) {
  console.error(`Migration check: the production database is missing ${pending.length} migration(s): ${pending.join(", ")}.`);
  console.error("Apply them with `npm run db:migrate` against production's DATABASE_URL, then redeploy.");
  process.exit(1);
}
console.log("Migration check: the production database is up to date.");
