import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A grey placeholder block. Size it with className. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("rounded-control bg-strip-hover motion-safe:animate-pulse", className)}
    />
  );
}

/** Wraps placeholders and tells screen readers what is loading. */
export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
