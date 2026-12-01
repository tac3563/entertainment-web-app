import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

// Postgres on Neon, through node-postgres. Use Neon's *pooled* connection string (the host has
// `-pooler` in it): serverless functions open many short-lived connections, and Neon's pooler
// absorbs them. Locally, any Postgres works.

declare global {
  // Reused across hot reloads in development, so each edit doesn't open a new pool.
  // eslint-disable-next-line no-var -- only `var` adds a property to globalThis's type.
  var cueDbPool: Pool | undefined;
}

let db: NodePgDatabase<typeof schema> | undefined;

/** The database, connected on first use so builds and pages that don't need it never connect. */
export function getDb(): NodePgDatabase<typeof schema> {
  if (db) return db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Add your Neon connection string to .env.local.");

  globalThis.cueDbPool ??= new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
  db = drizzle(globalThis.cueDbPool, { schema });
  return db;
}
