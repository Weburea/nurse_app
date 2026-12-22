import type { ReactNode } from "react";

type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
};

export function EmptyState({ icon, title, text, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <span
        aria-hidden
        className="flex size-14 items-center justify-center rounded-full bg-strip text-navy [&>svg]:size-7"
      >
        {icon}
      </span>
      <h3 className="text-card-title font-semibold text-ink">{title}</h3>
      <p className="max-w-sm text-body text-muted">{text}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
