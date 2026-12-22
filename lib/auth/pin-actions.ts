"use server";

import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/lib/db/client";
import { appUsers, authSessions } from "@/lib/db/schema";
import { writeAs } from "@/lib/db/write";
import { checkAccess, unlockWithPin } from "./access";
import { hashPin, LOCK_AFTER_MS, pinSchema } from "./pin";

export type SetPinResult = { ok: true } | { ok: false; message: string; signedOut?: boolean };

/** First sign-in: saves the PIN as a hash. Only allowed while no PIN is set. */
export async function setPinAction(pin: string, confirm: string): Promise<SetPinResult> {
  const access = await checkAccess(await headers());
  if (access.status === "signed-out") return { ok: false, message: "Please sign in again.", signedOut: true };
  if (access.status !== "needs-pin") return { ok: false, message: "A PIN is already set." };

  const parsed = pinSchema.safeParse(pin);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Enter 6 numbers" };
  if (pin !== confirm) return { ok: false, message: "The two PINs are not the same. Please start again." };

  const pinHash = await hashPin(parsed.data);
  await writeAs(access.user.id, (tx) =>
    tx.update(appUsers).set({ pinHash }).where(eq(appUsers.id, access.user.id)),
  );
  await db
    .update(authSessions)
    .set({ lastActiveAt: sql`now()`, pinFailures: 0 })
    .where(eq(authSessions.id, access.sessionId));
  return { ok: true };
}

export type UnlockActionResult =
  | { ok: true; lockInMs: number }
  | { ok: false; message: string }
  | { ok: false; signedOut: true };

export async function unlockAction(pin: string): Promise<UnlockActionResult> {
  const access = await checkAccess(await headers());
  if (access.status === "signed-out") return { ok: false, signedOut: true };
  if (access.status === "needs-pin") return { ok: false, message: "Set your PIN first." };
  if (!/^\d{6}$/.test(pin)) return { ok: false, message: "Enter your 6-number PIN." };

  const result = await unlockWithPin(access, pin);
  if (result.ok) return result;
  if ("signedOut" in result) return { ok: false, signedOut: true };
  return {
    ok: false,
    message:
      result.triesLeft === 1
        ? "That PIN is not right. 1 try left, then you will need your password."
        : `That PIN is not right. ${result.triesLeft} tries left.`,
  };
}

export type StillHere = { status: "ok"; lockInMs: number } | { status: "locked" | "signed-out" | "needs-pin" };

/** Sent while the app is in use, so the server knows this device is active. */
export async function stillHereAction(): Promise<StillHere> {
  const access = await checkAccess(await headers());
  if (access.status === "ok") return { status: "ok", lockInMs: Math.min(access.lockInMs, LOCK_AFTER_MS) };
  return { status: access.status };
}
