import "server-only";
import { checkAccess, type CurrentUser, type Deps } from "./access";
import { can, type Permission } from "./roles";

/**
 * For API routes. Returns the user, or the response to send instead:
 * 401 not signed in, 423 locked or no PIN yet, 403 wrong role.
 */
export async function apiUser(
  request: Request,
  permission: Permission,
  deps?: Deps,
): Promise<{ user: CurrentUser } | { response: Response }> {
  const access = await checkAccess(request.headers, deps);
  if (access.status === "signed-out") return { response: Response.json({ error: "Sign in first" }, { status: 401 }) };
  if (access.status !== "ok") return { response: Response.json({ error: "Unlock with your PIN first" }, { status: 423 }) };
  if (!can(access.user.role, permission)) {
    return { response: Response.json({ error: "Not allowed for your role" }, { status: 403 }) };
  }
  return { user: access.user };
}
