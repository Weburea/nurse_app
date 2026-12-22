"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { createInvite, createReset } from "@/lib/auth/links";
import { requireRole } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { appUsers } from "@/lib/db/schema";
import { writeAs } from "@/lib/db/write";
import { formatDateTime } from "@/lib/time";

export type MadeLink = { ok: true; url: string; until: string } | { ok: false; message: string };

function linkUrl(path: string): string {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return new URL(path, base).toString();
}

export async function makeInviteLink(): Promise<MadeLink> {
  const nurse = await requireRole("nurse");
  const link = await writeAs(nurse.id, (tx) => createInvite(tx, "head", nurse.id));
  return { ok: true, url: linkUrl(`/invite/${link.token}`), until: formatDateTime(link.expiresAt) };
}

export async function makeResetLink(userId: string): Promise<MadeLink> {
  const nurse = await requireRole("nurse");
  const id = z.guid().safeParse(userId);
  if (!id.success || id.data === nurse.id) return { ok: false, message: "Choose another user." };

  const [target] = await db
    .select({ id: appUsers.id })
    .from(appUsers)
    .where(and(eq(appUsers.id, id.data), eq(appUsers.active, true)))
    .limit(1);
  if (!target) return { ok: false, message: "That user was not found." };

  const link = await writeAs(nurse.id, (tx) => createReset(tx, target.id, nurse.id));
  return { ok: true, url: linkUrl(`/reset/${link.token}`), until: formatDateTime(link.expiresAt) };
}
