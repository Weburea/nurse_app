import type { ReactNode } from "react";
import { Bell, UserRound } from "lucide-react";
import { IconLink } from "@/components/ui/icon-button";

type PageHeaderProps = {
  title: string;
  /** One short line under the title. */
  intro?: string;
  /** Main button for this screen, shown on the right on desktop. */
  action?: ReactNode;
};

/**
 * Screen title. On phones it also holds the reminders bell and profile,
 * because the desktop top bar that holds them is hidden there.
 */
export function PageHeader({ title, intro, action }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <h1 className="flex-1 text-title font-semibold text-ink">{title}</h1>
        <div className="hidden md:block">{action}</div>
        <div className="flex gap-2 md:hidden">
          <IconLink href="/today" label="Check-backs" icon={<Bell />} />
          <IconLink href="/more" label="Your account" icon={<UserRound />} />
        </div>
      </div>
      {intro && <p className="text-body text-muted">{intro}</p>}
      {action && <div className="mt-3 md:hidden">{action}</div>}
    </header>
  );
}
