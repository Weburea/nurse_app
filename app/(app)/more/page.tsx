import type { Metadata } from "next";
import { Suspense } from "react";
import { Settings } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountSection } from "./account-section";

export const metadata: Metadata = { title: "More" };

export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />

      <Suspense fallback={<Skeleton className="h-48 rounded-card" />}>
        <AccountSection />
      </Suspense>

      <Card>
        <EmptyState
          icon={<Settings />}
          title="Settings are on the way"
          text="School name, closing time, reminders, the privacy notice and the list of devices will be here."
        />
      </Card>
    </>
  );
}
