import { ChartColumn, Ellipsis, House, Plus, Users, type LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The centre action: a larger orange button on phones. */
  main?: boolean;
};

export const navItems: NavItem[] = [
  { href: "/today", label: "Today", icon: House },
  { href: "/people", label: "People", icon: Users },
  { href: "/visits/new", label: "New visit", icon: Plus, main: true },
  { href: "/reports", label: "Reports", icon: ChartColumn },
  { href: "/more", label: "More", icon: Ellipsis },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
