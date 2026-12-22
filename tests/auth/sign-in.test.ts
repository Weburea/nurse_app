// @vitest-environment node
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { NextRequest } from "next/server";
import pg from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import { hasTestDb } from "../db/test-db";
import { createAuth, SESSION_DAYS, SIGN_IN_LIMIT } from "@/lib/auth/config";
import { acceptInvite, createInvite, createReset, resetPassword } from "@/lib/auth/links";
import { safeNextPath } from "@/lib/auth/next-path";
import * as schema from "@/lib/db/schema";
import { strictSslUrl } from "@/lib/db/url";
import { writeAs } from "@/lib/db/write";
import { proxy } from "@/proxy";

// The app's own client uses the real database. These tests pass the test branch in instead.
vi.mock("@/lib/db/client", () => ({ db: {} }));

const BASE = "http://localhost:3000";
const run = Date.now();
let ipCounter = 0;
// A different made-up address per request, so each test has its own sign-in counter.
const freshIp = () => `10.${Math.floor(run / 1000) % 250}.${run % 250}.${++ipCounter % 250}`;

describe("proxy (quick first gate)", () => {
  const visit = (path: string, cookie?: string) =>
    proxy(new NextRequest(`${BASE}${path}`, { headers: cookie ? { cookie } : {} }));

  test("sends a visitor with no sign-in cookie to sign in, remembering the page", () => {
    const res = visit("/people?class=Grade%202");
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get("location") ?? "");
    expect(to.pathname).toBe("/sign-in");
    expect(to.searchParams.get("next")).toBe("/people?class=Grade%202");
  });

  test("answers an API call with no cookie with 401, not a page", async () => {
    const res = visit("/api/people/10000000-0000-0000-0000-000000000001");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Sign in first" });
  });

  test("lets sign-in, invite, reset and the sign-in API through", () => {
    for (const path of ["/sign-in", "/invite/abc", "/reset/abc", "/api/auth/sign-in/email"]) {
      expect(visit(path).headers.get("location")).toBeNull();
    }
  });

  test("lets a request with a session cookie reach the page, where the server checks it", () => {
    expect(visit("/today", "better-auth.session_token=anything").headers.get("location")).toBeNull();
  });
});

describe("safeNextPath", () => {
  test("only returns to pages inside the app", () => {
    expect(safeNextPath("/people")).toBe("/people");
    expect(safeNextPath("//evil.example")).toBe("/today");
    expect(safeNextPath("https://evil.example")).toBe("/today");
    expect(safeNextPath("/\\evil.example")).toBe("/today");
    expect(safeNextPath("/sign-in")).toBe("/today");
    expect(safeNextPath(null)).toBe("/today");
  });
});

describe.skipIf(!hasTestDb)("sign-in (test branch)", () => {
  const pool = new pg.Pool({ connectionString: strictSslUrl(process.env.DATABASE_URL_TEST ?? "postgres://x") });
  const testDb = drizzle({ client: pool, schema });
  const auth = createAuth(testDb);
  const madeAuthUsers: string[] = [];

  afterAll(async () => {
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
  });

  async function makeUser(role: "nurse" | "head") {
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
      await client.query("insert into app_users (id, auth_user_id, full_name, role) values ($1, $2, $3, $4)", [
        appUserId,
        authUserId,
        `Test ${role}`,
        role,
      ]);
      await client.query("commit");
    } finally {
      client.release();
    }
    return { appUserId, authUserId, email, password };
  }

  function post(path: string, body: unknown, extra: Record<string, string> = {}) {
    return auth.handler(
      new Request(`${BASE}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: BASE, "x-forwarded-for": freshIp(), ...extra },
        body: JSON.stringify(body),
      }),
    );
  }

  const signIn = (email: string, password: string, ip = freshIp()) =>
    post("/sign-in/email", { email, password }, { "x-forwarded-for": ip });

  const cookieOf = (res: Response) =>
    res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");

  const sessionCount = async (authUserId: string) =>
    (await pool.query("select count(*)::int as n from auth_sessions where user_id = $1", [authUserId])).rows[0].n;

  test("the developer's script creates a nurse who can sign in", async () => {
    const email = `script.${run}@example.com`;
    const result = spawnSync(process.execPath, ["scripts/create-nurse.mjs", "--test"], {
      env: { ...process.env, NEW_NURSE_NAME: "Script Nurse", NEW_NURSE_EMAIL: email, NEW_NURSE_PASSWORD: "script password ok" },
      encoding: "utf8",
    });
    expect(result.stdout).toContain("Nurse account created");
    const { rows } = await pool.query(
      "select u.id, a.role from auth_users u join app_users a on a.auth_user_id = u.id where u.email = $1",
      [email],
    );
    madeAuthUsers.push(rows[0].id);
    expect(rows[0].role).toBe("nurse");
    expect((await signIn(email, "script password ok")).status).toBe(200);
  });

  test("a wrong password is refused and starts no session", async () => {
    const user = await makeUser("nurse");
    expect((await signIn(user.email, "not the password")).status).toBe(401);
    expect(await sessionCount(user.authUserId)).toBe(0);
  });

  test("public sign-up is switched off", async () => {
    const email = `signup.${run}@example.com`;
    const res = await post("/sign-up/email", { email, password: "a long test password", name: "Stranger" });
    expect(res.ok).toBe(false);
    const { rowCount } = await pool.query("select 1 from auth_users where email = $1", [email]);
    expect(rowCount).toBe(0);
  });

  test(`a session lasts ${SESSION_DAYS} days`, async () => {
    const user = await makeUser("nurse");
    expect((await signIn(user.email, user.password)).status).toBe(200);
    const { rows } = await pool.query(
      "select extract(epoch from expires_at - created_at) / 86400 as days from auth_sessions where user_id = $1",
      [user.authUserId],
    );
    expect(Number(rows[0].days)).toBeCloseTo(SESSION_DAYS, 1);
  });

  test("repeated tries are slowed down, even with the right password", async () => {
    const user = await makeUser("nurse");
    const ip = freshIp();
    for (let i = 0; i < SIGN_IN_LIMIT.max; i++) {
      expect((await signIn(user.email, "wrong password", ip)).status).toBe(401);
    }
    expect((await signIn(user.email, user.password, ip)).status).toBe(429);
    // Another address is not affected.
    expect((await signIn(user.email, user.password)).status).toBe(200);
  });

  test("a made-up session cookie is not accepted by the server", async () => {
    const session = await auth.api.getSession({
      headers: new Headers({ cookie: "better-auth.session_token=made-up.value" }),
    });
    expect(session).toBeNull();
  });

  test("sign out of all devices ends every session", async () => {
    const user = await makeUser("nurse");
    const phone = cookieOf(await signIn(user.email, user.password));
    const computer = cookieOf(await signIn(user.email, user.password));
    expect(await sessionCount(user.authUserId)).toBe(2);

    const res = await post("/revoke-sessions", {}, { cookie: phone });
    expect(res.status).toBe(200);
    expect(await sessionCount(user.authUserId)).toBe(0);
    expect(await auth.api.getSession({ headers: new Headers({ cookie: computer }) })).toBeNull();
  });

  describe("invite links", () => {
    test("work once, and make a head who can sign in", async () => {
      const nurse = await makeUser("nurse");
      const { token } = await writeAs(nurse.appUserId, (tx) => createInvite(tx, "head", nurse.appUserId), testDb);
      const email = `invited.${run}@example.com`;
      const input = { token, name: "Invited Head", email, password: "invited password" };

      expect(await acceptInvite(input, testDb)).toEqual({ ok: true });
      const { rows } = await pool.query(
        "select u.id, a.role from auth_users u join app_users a on a.auth_user_id = u.id where u.email = $1",
        [email],
      );
      madeAuthUsers.push(rows[0].id);
      expect(rows[0].role).toBe("head");
      expect((await signIn(email, "invited password")).status).toBe(200);

      expect(await acceptInvite({ ...input, email: `again.${run}@example.com` }, testDb)).toEqual({
        ok: false,
        problem: "used",
      });
    });

    test("expire after 48 hours", async () => {
      const nurse = await makeUser("nurse");
      const { token } = await writeAs(
        nurse.appUserId,
        async (tx) => {
          const link = await createInvite(tx, "head", nurse.appUserId);
          await tx.execute(
            `update one_time_links set expires_at = now() - interval '1 minute' where created_by = '${nurse.appUserId}'`,
          );
          return link;
        },
        testDb,
      );
      const result = await acceptInvite(
        { token, name: "Late Head", email: `late.${run}@example.com`, password: "late password ok" },
        testDb,
      );
      expect(result).toEqual({ ok: false, problem: "expired" });
    });

    test("cannot reuse an email that already has an account", async () => {
      const nurse = await makeUser("nurse");
      const { token } = await writeAs(nurse.appUserId, (tx) => createInvite(tx, "head", nurse.appUserId), testDb);
      const result = await acceptInvite({ token, name: "Copy", email: nurse.email, password: "copy password ok" }, testDb);
      expect(result).toEqual({ ok: false, problem: "email-taken" });
    });

    test("a made-up link is not found", async () => {
      const result = await acceptInvite(
        { token: "x".repeat(43), name: "Nobody", email: `nobody.${run}@example.com`, password: "nobody password" },
        testDb,
      );
      expect(result).toEqual({ ok: false, problem: "not-found" });
    });
  });

  describe("password reset links", () => {
    test("set a new password once, and sign the person out everywhere", async () => {
      const nurse = await makeUser("nurse");
      const head = await makeUser("head");
      expect((await signIn(head.email, head.password)).status).toBe(200);
      expect(await sessionCount(head.authUserId)).toBe(1);

      const { token } = await writeAs(nurse.appUserId, (tx) => createReset(tx, head.appUserId, nurse.appUserId), testDb);
      expect(await resetPassword({ token, password: "brand new password" }, testDb)).toEqual({ ok: true });

      expect(await sessionCount(head.authUserId)).toBe(0);
      expect((await signIn(head.email, head.password)).status).toBe(401);
      expect((await signIn(head.email, "brand new password")).status).toBe(200);
      expect(await resetPassword({ token, password: "another new password" }, testDb)).toEqual({
        ok: false,
        problem: "used",
      });
    });

    test("the developer's script makes a working reset link", async () => {
      const nurse = await makeUser("nurse");
      const result = spawnSync(process.execPath, ["scripts/reset-link.mjs", nurse.email, "--test"], { encoding: "utf8" });
      const token = result.stdout.match(/\/reset\/([A-Za-z0-9_-]+)/)?.[1];
      expect(token).toBeDefined();
      expect(await resetPassword({ token: token ?? "", password: "from the script" }, testDb)).toEqual({ ok: true });
      expect((await signIn(nurse.email, "from the script")).status).toBe(200);
    });
  });
});
