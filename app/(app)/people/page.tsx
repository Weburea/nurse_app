import type { Metadata } from "next";
import { Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "People" };

export default function PeoplePage() {
  return (
    <>
      <PageHeader title="People" intro="Pupils and staff, with their allergies, contacts and medicine consent." />

      <Card>
        <EmptyState
          icon={<Users />}
          title="No people yet"
          text="Pupils and staff you add, or import from the parent form, will be listed here. You will be able to search by name and filter by class."
        />
      </Card>
    </>
  );
}
