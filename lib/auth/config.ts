import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/lib/db/schema";
import { localNetworkAddresses } from "@/lib/dev-network";

export const SESSION_DAYS = 30;
export const MIN_PASSWORD_LENGTH = 10;
/** Five sign-in tries per five minutes from one address, then wait. */
export const SIGN_IN_LIMIT = { window: 5 * 60, max: 5 };

const DAY = 60 * 60 * 24;

/** Same app, different database, so tests can use the test branch. */
export function createAuth(database: NodePgDatabase<typeof schema>) {
  return betterAuth({
    appName: "School Nurse",
    baseURL: process.env.BETTER_AUTH_URL,
    database: drizzleAdapter(database, {
      provider: "pg",
      schema: {
        user: schema.authUsers,
        session: schema.authSessions,
        account: schema.authAccounts,
        verification: schema.authVerifications,
        rateLimit: schema.authRateLimits,
      },
    }),
    emailAndPassword: {
      enabled: true,
      // No public sign-up. New users arrive by invite link or the developer's script.
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: 128,
      autoSignIn: false,
    },
    session: {
      expiresIn: SESSION_DAYS * DAY,
      // Each day of use pushes the 30 days forward again.
      updateAge: DAY,
    },
    rateLimit: {
      enabled: true,
      // Stored in the database, so every server counts the same attempts.
      storage: "database",
      window: 60,
      max: 100,
      customRules: { "/sign-in/email": SIGN_IN_LIMIT },
    },
    // A phone on the same Wi-Fi may sign in to the dev server.
    trustedOrigins:
      process.env.NODE_ENV === "production" ? [] : localNetworkAddresses().map((ip) => `http://${ip}:3000`),
    advanced: {
      database: { generateId: () => crypto.randomUUID() },
      // Vercel sets x-vercel-forwarded-for itself, so visitors cannot fake it.
      // Each address gets its own count of sign-in tries.
      ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for"] },
    },
    // Must stay last: lets server actions set the sign-in cookie.
    plugins: [nextCookies()],
  });
}
