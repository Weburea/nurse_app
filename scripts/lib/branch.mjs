// Shared by the account scripts: connect to the real or test branch, with checks.
import { createHash, randomBytes } from "node:crypto";
import pg from "pg";

process.loadEnvFile(".env.local");

/** `--test` uses the test branch. Otherwise the real (production) branch. */
export function pickBranch(argv) {
  const test = argv.includes("--test");
  const key = test ? "DATABASE_URL_TEST" : "DATABASE_URL_UNPOOLED";
  const url = process.env[key];
  if (!url) throw new Error(`${key} is missing in .env.local`);
  if (test) {
    const host = (u) => new URL(u).hostname.replace("-pooler", "");
    if (host(url) === host(process.env.DATABASE_URL_UNPOOLED ?? "")) {
      throw new Error("DATABASE_URL_TEST points at the real branch. Nothing was changed.");
    }
  }
  const strict = new URL(url);
  strict.searchParams.set("sslmode", "verify-full");
  const base = test
    ? process.env.APP_URL ?? "http://localhost:3000"
    : process.env.PRODUCTION_APP_URL ?? process.env.APP_URL ?? "http://localhost:3000";
  return { name: test ? "test" : "production", url: strict.toString(), base };
}

export async function connect(url) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  return client;
}

/** Same as lib/auth/links.ts: the secret goes in the link, only its hash is stored. */
export function newLinkToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: createHash("sha256").update(token).digest("hex") };
}
