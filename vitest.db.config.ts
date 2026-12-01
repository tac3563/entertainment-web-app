import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Database tests: `npm run test:db`, with TEST_DATABASE_URL pointing at a throwaway Postgres.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/server-only.ts", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.db.test.ts"],
    environment: "node",
    setupFiles: ["test/db-setup.ts"],
    // Every test empties the same tables, so files can't run side by side.
    fileParallelism: false,
  },
});
