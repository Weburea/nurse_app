import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { checkAccess, type Access, type CurrentUser, type Role } from "./access";

export type { CurrentUser, Role } from "./access";

/** One check per request, however many components ask. */
export const getAccess = cache(async (): Promise<Access> => checkAccess(await headers()));

/** The page being opened, set by proxy.ts, so unlocking returns to it. */
async function currentPath(): Promise<string> {
  return (await headers()).get("x-pathname") ?? "/today";
}

/**
 * For pages and server actions: signed in, PIN set and unlocked, or sent to the
 * right screen. Checked on the server, so refreshing or a direct call cannot skip it.
 */
export async function requireUser(): Promise<CurrentUser> {
  const access = await getAccess();
  if (access.status === "signed-out") redirect("/sign-in");
  if (access.status === "needs-pin") redirect("/setup-pin");
  if (access.status === "locked") redirect(`/unlock?next=${encodeURIComponent(await currentPath())}`);
  return access.user;
}

/** Like requireUser, and also stops the request if the role is wrong. */
export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== role) throw new Error("Not allowed");
  return user;
}
