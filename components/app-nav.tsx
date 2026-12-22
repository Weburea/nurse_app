"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/auth/access";
import { isActive, itemsFor } from "./nav-items";

/** Phone menu, fixed to the bottom, clear of the home bar. */
export function BottomNav({ role = "nurse" }: { role?: Role }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-end justify-between px-[max(0.5rem,env(safe-area-inset-left))] pt-2 pb-2">
        {itemsFor(role).map(({ href, label, icon: Icon, main }) => {
          const active = isActive(pathname, href);

          if (main) {
            return (
              <li key={href} className="flex flex-1 justify-center">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className="-mt-7 flex flex-col items-center gap-1"
                >
                  <span
                    className={cn(
                      "flex size-14 items-center justify-center rounded-full bg-brand-strong text-white shadow-raised",
                      active && "ring-4 ring-navy ring-offset-2 ring-offset-card",
                    )}
                  >
                    <Icon aria-hidden className="size-7" />
                  </span>
                  <span className="text-small font-semibold text-ink">{label}</span>
                </Link>
              </li>
            );
          }

          return (
            <li key={href} className="flex flex-1 justify-center">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-13 min-w-14 flex-col items-center justify-center gap-0.5 rounded-card px-2 py-1.5 transition-colors",
                  active ? "bg-navy text-white" : "text-muted hover:bg-strip-hover",
                )}
              >
                <Icon aria-hidden className="size-5" />
                <span className="text-small font-medium">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Desktop and tablet menu: a centred pill bar at the top. */
export function TopNav({ role = "nurse" }: { role?: Role }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="hidden md:block">
      <ul className="flex items-center gap-1 rounded-full bg-card p-1 shadow-card">
        {itemsFor(role).map(({ href, label, icon: Icon, main }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-full px-4 text-label font-medium transition-colors",
                  active && "bg-navy text-white",
                  !active && main && "text-brand-strong hover:bg-strip-hover",
                  !active && !main && "text-muted hover:bg-strip-hover hover:text-ink",
                )}
              >
                <Icon aria-hidden className="size-[18px]" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
