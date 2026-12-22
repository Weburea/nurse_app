import type { Metadata } from "next";
import { ClipboardList, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "New visit" };

export default function NewVisitPage() {
  return (
    <>
      <PageHeader title="New visit" />

      <Card>
        <EmptyState
          icon={<ClipboardList />}
          title="Add people first"
          text="A visit starts by choosing who came to the clinic. Once pupils and staff are added in People, you can log their visits here."
          action={
            <LinkButton href="/people" variant="secondary" icon={<Users aria-hidden className="size-5" />}>
              Go to People
            </LinkButton>
          }
        />
      </Card>
    </>
  );
}
