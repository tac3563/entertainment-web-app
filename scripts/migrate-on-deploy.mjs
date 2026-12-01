// Runs before `next build` (npm's prebuild). On Vercel builds of production and of the `staging`
// branch, applies any migrations their database doesn't have yet, so a merge ships its schema with
// it. Each has a database of its own. Other builds (PR previews, CI, local) skip it: a PR's
// migrations mustn't reach a shared database before the PR is merged.
//
// The old deployment keeps serving until this build finishes, so every migration has to work with
// the code before it too: add tables and columns first, and remove old ones in a later deploy.

import { readFile } from "node:fs/promises";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

/** Any constant: Postgres advisory locks are numbered, and this one means "migrating Cue". */
const MIGRATION_LOCK = 742_019;

/** Which deployment this is, if it's one that migrates: production, or the `staging` branch. */
const target =
  process.env.VERCEL_ENV === "production"
    ? "production"
    : process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "staging"
      ? "staging"
      : null;

if (!target) {
  console.log("Migrations: skipped (only production and staging deploys migrate).");
  process.exit(0);
}

// Neon's pooler can't hold a session lock, so migrate over a direct connection when there is one.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  // A deploy without a database runs without rooms or saved lists, which the app supports.
  console.warn("Migrations: skipped, DATABASE_URL isn't set.");
  process.exit(0);
}

const journal = JSON.parse(await readFile(new URL("../drizzle/meta/_journal.json", import.meta.url), "utf8"));
const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  // Two builds at once (two quick merges) take turns, so only one applies each migration.
  await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK]);

  const applied = await lastApplied(client);
  const pending = journal.entries.filter((entry) => entry.when > applied).map((entry) => entry.tag);
  if (pending.length === 0) {
    console.log(`Migrations: the ${target} database is up to date.`);
  } else {
    console.log(`Migrations: applying ${pending.join(", ")} to ${target}…`);
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
    console.log(`Migrations: applied ${pending.length}.`);
  }
} catch (error) {
  // The build stops, so code that needs the new schema never goes live without it.
  console.error("Migrations: failed, so this deploy stops here.", error);
  process.exitCode = 1;
} finally {
  await client.query("select pg_advisory_unlock($1)", [MIGRATION_LOCK]).catch(() => {});
  await client.end();
}

/** When the newest applied migration was made, the same marker Drizzle's migrator compares. */
async function lastApplied(db) {
  try {
    const { rows } = await db.query("select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1");
    return rows.length > 0 ? Number(rows[0].created_at) : 0;
  } catch (error) {
    // 42P01 / 3F000: the table or schema doesn't exist yet, so nothing has been applied.
    if (error.code === "42P01" || error.code === "3F000") return 0;
    throw error;
  }
}
