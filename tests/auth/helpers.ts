import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import "../db/test-db";
import { createAuth } from "@/lib/auth/config";
import { hashPin } from "@/lib/auth/pin";
import * as schema from "@/lib/db/schema";
import { strictSslUrl } from "@/lib/db/url";

export const BASE = "http://localhost:3000";

/** Sign-in pieces wired to the TEST branch. Call close() in afterAll. */
export function testAuth() {
  const pool = new pg.Pool({ connectionString: strictSslUrl(process.env.DATABASE_URL_TEST ?? "postgres://x") });
  const db = drizzle({ client: pool, schema });
  const auth = createAuth(db);
  const madeAuthUsers: string[] = [];
  const run = Date.now();
  let ipCounter = 0;
  const freshIp = () => `10.${Math.floor(run / 1000) % 250}.${run % 250}.${++ipCounter % 250}`;

  async function makeUser(role: "nurse" | "head", options: { pin?: string } = {}) {
    const appUserId = randomUUID();
    const authUserId = randomUUID();
    const email = `${role}.${run}.${madeAuthUsers.length}@example.com`;
    const password = "a long test password";
    madeAuthUsers.push(authUserId);
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true)", [appUserId]);
      await client.query("insert into auth_users (id, name, email, email_verified) values ($1, $2, $3, true)", [
        authUserId,
        `Test ${role}`,
        email,
      ]);
      await client.query(
        "insert into auth_accounts (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $2, $3)",
        [randomUUID(), authUserId, await hashPassword(password)],
      );
      await client.query(
        "insert into app_users (id, auth_user_id, full_name, role, pin_hash) values ($1, $2, $3, $4, $5)",
        [appUserId, authUserId, `Test ${role}`, role, options.pin ? await hashPin(options.pin) : null],
      );
      await client.query("commit");
    } finally {
      client.release();
    }
    return { appUserId, authUserId, email, password };
  }

  /** Signs in through the real endpoint and returns the cookie header for later requests. */
  async function signIn(email: string, password: string): Promise<string> {
    const res = await auth.handler(
      new Request(`${BASE}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: BASE, "x-forwarded-for": freshIp() },
        body: JSON.stringify({ email, password }),
      }),
    );
    if (res.status !== 200) throw new Error(`Sign-in failed with ${res.status}`);
    return res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
  }

  async function close() {
    const client = await pool.connect();
    try {
      await client.query("begin");
      const { rows } = await client.query("select id from app_users where auth_user_id = any($1)", [madeAuthUsers]);
      const appIds = rows.map((r) => r.id as string);
      if (appIds.length) {
        await client.query("select set_config('app.user_id', $1, true)", [appIds[0]]);
        await client.query("delete from one_time_links where user_id = any($1) or created_by = any($1)", [appIds]);
        await client.query("delete from app_users where id = any($1)", [appIds]);
      }
      await client.query("delete from auth_users where id = any($1)", [madeAuthUsers]);
      await client.query("commit");
    } finally {
      client.release();
      await pool.end();
    }
  }

  return { pool, db, auth, makeUser, signIn, close };
}
