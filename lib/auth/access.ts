import "server-only";
import { and, eq, lt, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { auth } from "./auth";
import type { createAuth } from "./config";
import { MAX_PIN_FAILURES, msUntilLock, pinMatches, TOUCH_EVERY_MS, LOCK_AFTER_MS } from "./pin";

const { appUsers, authSessions, authUsers } = schema;

export type Role = "nurse" | "head";
export type CurrentUser = { id: string; name: string; email: string; role: Role };

export type Access =
  | { status: "signed-out" }
  | { status: "needs-pin"; user: CurrentUser; sessionId: string }
  | { status: "locked"; user: CurrentUser; sessionId: string }
  | { status: "ok"; user: CurrentUser; sessionId: string; lockInMs: number };

export type Deps = { auth: ReturnType<typeof createAuth>; db: NodePgDatabase<typeof schema> };
const appDeps: Deps = { auth, db };

/**
 * The server's check for every page, action and API route:
 * signed in, PIN set, not locked. Using the app counts as activity.
 */
export async function checkAccess(requestHeaders: Headers, deps: Deps = appDeps): Promise<Access> {
  const session = await deps.auth.api.getSession({ headers: requestHeaders });
  if (!session) return { status: "signed-out" };
  const sessionId = session.session.id;

  const [row] = await deps.db
    .select({
      id: appUsers.id,
      name: appUsers.fullName,
      email: authUsers.email,
      role: appUsers.role,
      pinHash: appUsers.pinHash,
      lastActiveAt: authSessions.lastActiveAt,
    })
    .from(authSessions)
    .innerJoin(authUsers, eq(authUsers.id, authSessions.userId))
    .innerJoin(appUsers, eq(appUsers.authUserId, authUsers.id))
    .where(and(eq(authSessions.id, sessionId), eq(appUsers.active, true)))
    .limit(1);

  if (!row || (row.role !== "nurse" && row.role !== "head")) return { status: "signed-out" };
  const user: CurrentUser = { id: row.id, name: row.name, email: row.email, role: row.role };

  if (!row.pinHash) return { status: "needs-pin", user, sessionId };
  if (msUntilLock(row.lastActiveAt) <= 0) return { status: "locked", user, sessionId };

  // Record use, at most every 30 seconds. Never unlocks: the lock check above runs first.
  const touched = await deps.db
    .update(authSessions)
    .set({ lastActiveAt: sql`now()` })
    .where(
      and(
        eq(authSessions.id, sessionId),
        lt(authSessions.lastActiveAt, sql`now() - make_interval(secs => ${TOUCH_EVERY_MS / 1000})`),
      ),
    )
    .returning({ id: authSessions.id });

  const lockInMs = touched.length > 0 ? LOCK_AFTER_MS : msUntilLock(row.lastActiveAt);
  return { status: "ok", user, sessionId, lockInMs };
}

export type UnlockResult = { ok: true; lockInMs: number } | { ok: false; triesLeft: number } | { ok: false; signedOut: true };

/** Checks the PIN for a locked (or open) device. Five wrong PINs sign this device out. */
export async function unlockWithPin(
  access: Extract<Access, { status: "locked" | "ok" }>,
  pin: string,
  deps: Deps = appDeps,
): Promise<UnlockResult> {
  const [user] = await deps.db
    .select({ pinHash: appUsers.pinHash })
    .from(appUsers)
    .where(eq(appUsers.id, access.user.id))
    .limit(1);

  if (user?.pinHash && (await pinMatches(user.pinHash, pin))) {
    await deps.db
      .update(authSessions)
      .set({ lastActiveAt: sql`now()`, pinFailures: 0 })
      .where(eq(authSessions.id, access.sessionId));
    return { ok: true, lockInMs: LOCK_AFTER_MS };
  }

  const [counted] = await deps.db
    .update(authSessions)
    .set({ pinFailures: sql`${authSessions.pinFailures} + 1` })
    .where(eq(authSessions.id, access.sessionId))
    .returning({ failures: authSessions.pinFailures });

  const failures = counted?.failures ?? MAX_PIN_FAILURES;
  if (failures >= MAX_PIN_FAILURES) {
    await deps.db.delete(authSessions).where(eq(authSessions.id, access.sessionId));
    return { ok: false, signedOut: true };
  }
  return { ok: false, triesLeft: MAX_PIN_FAILURES - failures };
}
