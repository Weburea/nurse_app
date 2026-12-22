import type { Role } from "./access";

/**
 * What each role may do, from docs/flow.md section 2.
 * "Reports with names" for the head depends on a school setting (prompt 23).
 */
export const PERMISSIONS = {
  logAndEditVisits: ["nurse"],
  seeHealthProfiles: ["nurse"],
  seeSummaryReports: ["nurse", "head"],
  inviteUsers: ["nurse"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}
