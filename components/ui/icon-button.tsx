import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

const base = "relative inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors";
const plainTone = "bg-card text-navy border border-line hover:bg-strip-hover";

/** Round icon that goes to another screen, such as the reminders bell. */
export function IconLink({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  return (
    <Link href={href} aria-label={label} className={cn(base, plainTone)}>
      <span aria-hidden className="[&>svg]:size-5">
        {icon}
      </span>
    </Link>
  );
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** Read aloud by screen readers. Required because the button has no visible words. */
  label: string;
  icon: ReactNode;
  tone?: "plain" | "navy";
  /** Small number in the corner, for example reminders due. */
  count?: number;
};

export function IconButton({
  label,
  icon,
  tone = "plain",
  count,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  const showCount = count !== undefined && count > 0;
  return (
    <button
      type={type}
      aria-label={showCount ? `${label}, ${count}` : label}
      className={cn(
        base,
        "disabled:cursor-not-allowed disabled:opacity-50",
        tone === "plain" && plainTone,
        tone === "navy" && "bg-navy text-white hover:bg-navy-hover",
        className,
      )}
      {...rest}
    >
      <span aria-hidden className="[&>svg]:size-5">
        {icon}
      </span>
      {showCount && (
        <span
          aria-hidden
          className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-brand-strong px-1 text-small font-semibold text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}
