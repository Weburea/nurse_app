import { defineConfig } from "drizzle-kit";

// Used by drizzle-kit to create migration files and read the database layout.
// Applying migrations is done by scripts/migrate.mjs, which picks the branch.
process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./db/migrations",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? "" },
});
