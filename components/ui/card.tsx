import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn("rounded-card bg-card p-4 shadow-card md:p-6", className)}
      {...rest}
    />
  );
}

type CardHeaderProps = {
  title: string;
  icon?: ReactNode;
  /** Buttons or links on the right, such as "See all". */
  action?: ReactNode;
  /** Heading level, so the page keeps a correct outline. */
  as?: "h2" | "h3";
};

export function CardHeader({ title, icon, action, as: Heading = "h2" }: CardHeaderProps) {
  return (
    <header className="mb-4 flex items-center gap-3">
      {icon && (
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-white [&>svg]:size-[18px]"
        >
          {icon}
        </span>
      )}
      <Heading className="flex-1 text-card-title font-semibold text-ink">{title}</Heading>
      {action}
    </header>
  );
}
