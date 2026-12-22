import { existsSync } from "node:fs";
import pg from "pg";
import { strictSslUrl } from "@/lib/db/url";

/**
 * Database tests run only against the TEST branch (invented people).
 * Every test works inside a transaction that is rolled back, so nothing stays behind.
 */
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const testUrl = process.env.DATABASE_URL_TEST;
// The real branch is identified by its direct address. DATABASE_URL may point at the test branch on this computer.
const realUrls = [process.env.DATABASE_URL_UNPOOLED].filter(
  (u): u is string => Boolean(u),
);
const host = (u: string) => new URL(u).hostname.replace("-pooler", "");

if (testUrl && realUrls.some((u) => host(u) === host(testUrl))) {
  throw new Error("DATABASE_URL_TEST points at the real branch. Database tests will not run.");
}

export const hasTestDb = Boolean(testUrl);

export const NURSE = "00000000-0000-0000-0000-000000000001";
export const TOBI = "10000000-0000-0000-0000-000000000001";

export async function connect(): Promise<pg.Client> {
  if (!testUrl) throw new Error("DATABASE_URL_TEST is missing in .env.local");
  const client = new pg.Client({ connectionString: strictSslUrl(testUrl) });
  await client.connect();
  return client;
}

/** Runs the work inside BEGIN ... ROLLBACK. */
export async function inRolledBackTransaction<T>(
  client: pg.Client,
  work: () => Promise<T>,
): Promise<T> {
  await client.query("begin");
  try {
    return await work();
  } finally {
    await client.query("rollback");
  }
}

export async function actAs(client: pg.Client, userId: string): Promise<void> {
  await client.query("select set_config('app.user_id', $1, true)", [userId]);
}
