import { createHmac } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { z } from "zod";

export const PIN_LENGTH = 6;
export const MAX_PIN_FAILURES = 5;
/** Lock after 10 minutes without use. */
export const LOCK_AFTER_MS = 10 * 60 * 1000;
/** Record use at most this often, to keep database writes low. */
export const TOUCH_EVERY_MS = 30 * 1000;

/** True for PINs that are easy to guess, such as 111111, 123456 or 654321. */
function isEasyPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const steps = [...pin].slice(1).map((d, i) => Number(d) - Number(pin[i]));
  return steps.every((s) => s === 1) || steps.every((s) => s === -1);
}

export const pinSchema = z
  .string()
  .regex(/^\d{6}$/, `Enter ${PIN_LENGTH} numbers`)
  .refine((pin) => !isEasyPin(pin), "Choose a PIN that is harder to guess");

/**
 * A 6-digit PIN has only a million options, so it is mixed with the server
 * secret before hashing. A copy of the database alone is not enough to try them all.
 */
function pepper(pin: string): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is missing");
  return createHmac("sha256", secret).update(pin).digest("hex");
}

export function hashPin(pin: string): Promise<string> {
  return hashPassword(pepper(pin));
}

export function pinMatches(hash: string, pin: string): Promise<boolean> {
  return verifyPassword({ hash, password: pepper(pin) });
}

/** How long until this device locks. Zero or less means locked. */
export function msUntilLock(lastActiveAt: Date, now: Date = new Date()): number {
  return lastActiveAt.getTime() + LOCK_AFTER_MS - now.getTime();
}
