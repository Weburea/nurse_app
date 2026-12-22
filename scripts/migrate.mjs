// Applies new files in db/migrations to one Neon branch.
//   node scripts/migrate.mjs production   uses DATABASE_URL_UNPOOLED
//   node scripts/migrate.mjs test         uses DATABASE_URL_TEST
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

process.loadEnvFile(".env.local");
const target = process.argv[2];
const key = { production: "DATABASE_URL_UNPOOLED", test: "DATABASE_URL_TEST" }[target];
if (!key) {
  console.log("Say which branch: node scripts/migrate.mjs production | test");
  process.exit(1);
}
if (!process.env[key]) {
  console.log(`${key} is missing in .env.local`);
  process.exit(1);
}

const url = new URL(process.env[key]);
url.searchParams.set("sslmode", "verify-full");
const pool = new pg.Pool({ connectionString: url.toString(), max: 1 });
await migrate(drizzle({ client: pool }), { migrationsFolder: "db/migrations" });
const { rows } = await pool.query("select count(*)::int as n from drizzle.__drizzle_migrations");
console.log(`${target}: up to date, ${rows[0].n} migration(s) applied in total`);
await pool.end();
