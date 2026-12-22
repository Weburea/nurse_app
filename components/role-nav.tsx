import { getAccess } from "@/lib/auth/session";
import { BottomNav, TopNav } from "./app-nav";

async function currentRole() {
  const access = await getAccess();
  return access.status === "signed-out" ? "nurse" : access.user.role;
}

/** The menu for this user's role. While loading, the full menu shows. */
export async function RoleBottomNav() {
  const role = await currentRole();
  return <BottomNav role={role} />;
}

export async function RoleTopNav() {
  const role = await currentRole();
  return <TopNav role={role} />;
}

/** Same size as the menus, shown for a moment while the role is checked. */
export function BottomNavPlaceholder() {
  return (
    <div
      aria-hidden
      className="fixed inset-x-0 bottom-0 z-40 h-[calc(4.5rem+env(safe-area-inset-bottom))] border-t border-line bg-card md:hidden"
    />
  );
}

export function TopNavPlaceholder() {
  return <div aria-hidden className="hidden h-[52px] w-[480px] rounded-full bg-card shadow-card md:block" />;
}
