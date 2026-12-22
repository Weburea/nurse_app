import type { Metadata } from "next";
import { Suspense } from "react";
import { BellRing, ChartColumn, ClipboardList, Plus } from "lucide-react";
import { AppLoading } from "@/components/app-loading";
import { PageHeader } from "@/components/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { can } from "@/lib/auth/roles";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <>
      <PageHeader title="Today" />
      <Suspense fallback={<AppLoading />}>
        <TodayForRole />
      </Suspense>
    </>
  );
}

/** The nurse sees the log and check-backs. The head sees summary numbers only (docs/flow.md). */
async function TodayForRole() {
  const user = await requireUser();

  if (!can(user.role, "logAndEditVisits")) {
    return (
      <Card>
        <CardHeader title="Today's summary" icon={<ChartColumn />} />
        <EmptyState
          icon={<ChartColumn />}
          title="No numbers yet"
          text="Once the nurse logs visits, today's totals appear here. Names and health details are not shown."
          action={
            <LinkButton href="/reports" variant="secondary">
              Go to Reports
            </LinkButton>
          }
        />
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader title="Check-backs" icon={<BellRing />} />
        <EmptyState
          icon={<BellRing />}
          title="No check-backs due"
          text="When you set a check-back time on a visit, it appears here when it is due, with overdue ones first."
        />
      </Card>

      <Card>
        <CardHeader title="Today's log" icon={<ClipboardList />} />
        <EmptyState
          icon={<ClipboardList />}
          title="No visits logged today"
          text="Each pupil or staff member who comes to the clinic today will be listed here, newest first."
          action={
            <LinkButton href="/visits/new" icon={<Plus aria-hidden className="size-5" />}>
              New visit
            </LinkButton>
          }
        />
      </Card>
    </>
  );
}
