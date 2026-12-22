import { cn } from "@/lib/cn";

/**
 * alert: allergy, overdue, consent refused
 * waiting: open visit, check-back due, not recorded
 * good: closed, parent informed, consent given
 * info: new, staff
 */
export type StatusTone = "alert" | "waiting" | "good" | "info" | "neutral";

const tones: Record<StatusTone, string> = {
  alert: "bg-alert-soft text-alert",
  waiting: "bg-waiting-soft text-waiting",
  good: "bg-good-soft text-good",
  info: "bg-info-soft text-info",
  neutral: "bg-strip text-muted",
};

/** Colour is never the only signal, so a word is always required. */
export function StatusLabel({ tone, children }: { tone: StatusTone; children: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-label font-medium whitespace-nowrap",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
