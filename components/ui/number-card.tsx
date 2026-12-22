import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

type NumberCardProps = {
  label: string;
  value: number;
  icon?: ReactNode;
  /** Plain words such as "4 more than last week". No arrows or good/bad colours. */
  note?: string;
  /** Tapping the card opens the matching list. */
  href?: string;
};

export function NumberCard({ label, value, icon, note, href }: NumberCardProps) {
  // Label sits under the number so it has the full card width on a 360px phone.
  const body = (
    <>
      <div className="flex items-center justify-between">
        {icon ? (
          <span
            aria-hidden
            className="flex size-9 items-center justify-center rounded-full bg-strip text-navy [&>svg]:size-[18px]"
          >
            {icon}
          </span>
        ) : (
          <span />
        )}
        {href && <ChevronRight aria-hidden className="size-5 text-muted" />}
      </div>
      <span className="mt-2 text-number font-semibold text-ink tabular-nums">{value}</span>
      <span className="text-label font-medium text-muted">{label}</span>
      {note && <span className="text-small text-muted">{note}</span>}
    </>
  );

  const classes = "flex flex-col rounded-card bg-card p-4 shadow-card";

  if (href) {
    return (
      <Link href={href} className={cn(classes, "transition-colors hover:bg-strip-hover")}>
        {body}
      </Link>
    );
  }
  return <div className={classes}>{body}</div>;
}
