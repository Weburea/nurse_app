import { ChartColumn, Ellipsis, House, Plus, Users, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/auth/access";
import { can, type Permission } from "@/lib/auth/roles";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The centre action: a larger orange button on phones. */
  main?: boolean;
  /** Hidden from roles without it. The server also blocks the page itself. */
  permission?: Permission;
};

export const navItems: NavItem[] = [
  { href: "/today", label: "Today", icon: House },
  { href: "/people", label: "People", icon: Users, permission: "seeHealthProfiles" },
  { href: "/visits/new", label: "New visit", icon: Plus, main: true, permission: "logAndEditVisits" },
  { href: "/reports", label: "Reports", icon: ChartColumn },
  { href: "/more", label: "More", icon: Ellipsis },
];

export function itemsFor(role: Role): NavItem[] {
  return navItems.filter((item) => !item.permission || can(role, item.permission));
}

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
