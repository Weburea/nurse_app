import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { writeAs, type WriteTx } from "@/lib/db/write";
import type { Role } from "./session";

const { appUsers, authAccounts, authSessions, authUsers, oneTimeLinks } = schema;
type Database = NodePgDatabase<typeof schema>;

export const INVITE_HOURS = 48;
export const RESET_HOURS = 24;

export type LinkKind = "invite" | "reset";
export type NewLink = { token: string; expiresAt: Date };
export type LinkProblem = "not-found" | "used" | "expired";

/** The secret goes in the link. Only its hash is stored. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function newToken(): string {
  return randomBytes(32).toString("base64url");
}

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

export async function createInvite(tx: WriteTx, role: Role, createdBy: string): Promise<NewLink> {
  const token = newToken();
  const expiresAt = hoursFromNow(INVITE_HOURS);
  await tx.insert(oneTimeLinks).values({ kind: "invite", tokenHash: hashToken(token), role, createdBy, expiresAt });
  return { token, expiresAt };
}

export async function createReset(tx: WriteTx, userId: string, createdBy: string | null): Promise<NewLink> {
  const token = newToken();
  const expiresAt = hoursFromNow(RESET_HOURS);
  await tx.insert(oneTimeLinks).values({ kind: "reset", tokenHash: hashToken(token), userId, createdBy, expiresAt });
  return { token, expiresAt };
}

type LinkRow = typeof oneTimeLinks.$inferSelect;

/** Looks a link up without using it, to decide what the page shows. */
export async function checkLink(
  token: string,
  kind: LinkKind,
  database: Database = db,
): Promise<{ ok: true; link: LinkRow } | { ok: false; problem: LinkProblem }> {
  const [link] = await database
    .select()
    .from(oneTimeLinks)
    .where(and(eq(oneTimeLinks.tokenHash, hashToken(token)), eq(oneTimeLinks.kind, kind)))
    .limit(1);
  if (!link) return { ok: false, problem: "not-found" };
  if (link.usedAt) return { ok: false, problem: "used" };
  if (link.expiresAt <= new Date()) return { ok: false, problem: "expired" };
  return { ok: true, link };
}

/** Marks the link used in the same step that checks it, so two taps cannot both succeed. */
async function useLink(tx: WriteTx, token: string, kind: LinkKind): Promise<LinkRow | null> {
  const [link] = await tx
    .update(oneTimeLinks)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(oneTimeLinks.tokenHash, hashToken(token)),
        eq(oneTimeLinks.kind, kind),
        isNull(oneTimeLinks.usedAt),
        gt(oneTimeLinks.expiresAt, sql`now()`),
      ),
    )
    .returning();
  return link ?? null;
}

export type AcceptResult = { ok: true } | { ok: false; problem: LinkProblem | "email-taken" };

/** Creates the new user's login and app account, and uses up the invite. All or nothing. */
export async function acceptInvite(
  input: { token: string; name: string; email: string; password: string },
  database: Database = db,
): Promise<AcceptResult> {
  const check = await checkLink(input.token, "invite", database);
  if (!check.ok) return check;

  const email = input.email.trim().toLowerCase();
  const [taken] = await database.select({ id: authUsers.id }).from(authUsers).where(eq(authUsers.email, email)).limit(1);
  if (taken) return { ok: false, problem: "email-taken" };

  const appUserId = crypto.randomUUID();
  const authUserId = crypto.randomUUID();
  const passwordHash = await hashPassword(input.password);

  // The new user is recorded as the one who made these changes.
  return writeAs(
    appUserId,
    async (tx) => {
      const link = await useLink(tx, input.token, "invite");
      if (!link || !link.role) return { ok: false, problem: "used" } as const;

      await tx.insert(authUsers).values({ id: authUserId, name: input.name.trim(), email, emailVerified: true });
      await tx.insert(authAccounts).values({
        id: crypto.randomUUID(),
        accountId: authUserId,
        providerId: "credential",
        userId: authUserId,
        password: passwordHash,
      });
      await tx.insert(appUsers).values({ id: appUserId, authUserId, fullName: input.name.trim(), role: link.role });
      return { ok: true } as const;
    },
    database,
  );
}

export type ResetResult = { ok: true } | { ok: false; problem: LinkProblem };

/** Sets a new password, uses up the link, and signs the person out everywhere. All or nothing. */
export async function resetPassword(
  input: { token: string; password: string },
  database: Database = db,
): Promise<ResetResult> {
  const check = await checkLink(input.token, "reset", database);
  if (!check.ok) return check;
  const userId = check.link.userId;
  if (!userId) return { ok: false, problem: "not-found" };

  const passwordHash = await hashPassword(input.password);

  return writeAs(
    userId,
    async (tx) => {
      const link = await useLink(tx, input.token, "reset");
      if (!link) return { ok: false, problem: "used" } as const;

      const [user] = await tx.select({ authUserId: appUsers.authUserId }).from(appUsers).where(eq(appUsers.id, userId));
      if (!user) return { ok: false, problem: "not-found" } as const;

      const updated = await tx
        .update(authAccounts)
        .set({ password: passwordHash, updatedAt: new Date() })
        .where(and(eq(authAccounts.userId, user.authUserId), eq(authAccounts.providerId, "credential")))
        .returning({ id: authAccounts.id });
      if (updated.length === 0) {
        await tx.insert(authAccounts).values({
          id: crypto.randomUUID(),
          accountId: user.authUserId,
          providerId: "credential",
          userId: user.authUserId,
          password: passwordHash,
        });
      }
      await tx.delete(authSessions).where(eq(authSessions.userId, user.authUserId));
      return { ok: true } as const;
    },
    database,
  );
}
