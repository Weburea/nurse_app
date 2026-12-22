import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { strictSslUrl } from "./url";

// The pooled Neon address. Vercel closes idle connections before a function sleeps.
function createPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing. Add it to .env.local and to Vercel.");
  const pool = new Pool({
    connectionString: strictSslUrl(url),
    // Give up on a slow network instead of hanging the page.
    connectionTimeoutMillis: 10_000,
    // Close idle connections before Neon or the network drops them.
    idleTimeoutMillis: 30_000,
  });
  // A dropped idle connection must not crash the server. The pool opens a new one when needed.
  pool.on("error", (error) => console.error("Database connection dropped:", error.message));
  return pool;
}

const globalForDb = globalThis as unknown as { nurseAppPool?: Pool };

// One pool per server process. In development, hot reload would otherwise open a new one each edit.
export const pool = globalForDb.nurseAppPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.nurseAppPool = pool;
attachDatabasePool(pool);

/**
 * For reading. Changes to recorded tables made here are refused by the
 * database, because no user is set. Use writeAs() from ./write for changes.
 */
export const db = drizzle({ client: pool, schema });

export type Database = typeof db;
