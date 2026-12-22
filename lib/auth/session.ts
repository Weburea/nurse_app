import "server-only";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db/client";
import { appUsers, authUsers } from "@/lib/db/schema";
import { auth } from "./auth";

export type Role = "nurse" | "head";

export type CurrentUser = {
  /** app_users.id, used for writeAs() and history. */
  id: string;
  name: string;
  email: string;
  role: Role;
};

/**
 * The real check: reads the session from the database on every request.
 * The proxy only looks for a cookie, which anyone could fake.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const [row] = await db
    .select({ id: appUsers.id, name: appUsers.fullName, email: authUsers.email, role: appUsers.role })
    .from(appUsers)
    .innerJoin(authUsers, eq(authUsers.id, appUsers.authUserId))
    .where(and(eq(appUsers.authUserId, session.user.id), eq(appUsers.active, true)))
    .limit(1);

  if (!row || (row.role !== "nurse" && row.role !== "head")) return null;
  return { ...row, role: row.role };
}

/** For pages: sends anyone not signed in to the sign-in page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

/** For server actions and API routes: stops the request if the role is wrong. */
export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== role) throw new Error("Not allowed");
  return user;
}
