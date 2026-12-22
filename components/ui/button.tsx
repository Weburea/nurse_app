import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 text-body font-semibold transition-colors";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-brand-strong text-white hover:bg-brand-hover",
  secondary: "bg-card text-navy border border-line-strong hover:bg-strip-hover",
  quiet: "bg-transparent text-navy hover:bg-strip-hover",
  danger: "bg-card text-alert border border-alert hover:bg-alert-soft",
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
};

export function Button({
  variant = "primary",
  icon,
  loading = false,
  fullWidth = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        base,
        "disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        fullWidth && "w-full",
        className,
      )}
      {...rest}
    >
      {loading ? (
        <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

/** Looks like a button but goes to another screen. */
export function LinkButton({
  href,
  variant = "primary",
  icon,
  fullWidth = false,
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  icon?: ReactNode;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cn(base, variants[variant], fullWidth && "w-full", className)}>
      {icon}
      {children}
    </Link>
  );
}
