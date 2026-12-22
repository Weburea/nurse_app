import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "More" };

export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />

      <Card>
        <EmptyState
          icon={<Settings />}
          title="Settings are on the way"
          text="School name, closing time, reminders, users, the privacy notice and sign out will be here."
        />
      </Card>
    </>
  );
}
