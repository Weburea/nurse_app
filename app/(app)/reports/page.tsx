import type { Metadata } from "next";
import { ChartColumn } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <>
      <PageHeader title="Reports" />

      <Card>
        <EmptyState
          icon={<ChartColumn />}
          title="No reports yet"
          text="Daily, weekly and monthly reports appear here once visits are logged. You will be able to print them or save them as PDF."
        />
      </Card>
    </>
  );
}
