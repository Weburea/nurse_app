import type { Metadata } from "next";
import { Suspense } from "react";
import { AppLoading } from "@/components/app-loading";
import { PageHeader } from "@/components/page-header";
import { RequirePermission } from "@/components/require-permission";
import { Card, CardHeader } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { CHOICE_LISTS, getQuickChoices, LIST_NAMES } from "@/lib/db/quick-choices";
import { ListEditor } from "./list-editor";

export const metadata: Metadata = { title: "Quick choices" };

export default function QuickChoicesPage() {
  return (
    <>
      <PageHeader
        title="Quick choices"
        intro="The buttons on New visit. Put the ones you use most at the top. Hidden ones stay in old visits."
      />
      <Suspense fallback={<AppLoading />}>
        <RequirePermission permission="logAndEditVisits">
          <Lists />
        </RequirePermission>
      </Suspense>
    </>
  );
}

async function Lists() {
  const nurse = await requireRole("nurse");
  const choices = await getQuickChoices(nurse, true);
  return (
    <>
      {CHOICE_LISTS.map((list) => (
        <Card key={list}>
          <CardHeader title={LIST_NAMES[list]} />
          {/* The key changes when the saved list changes, so the editor starts from the latest version. */}
          <ListEditor
            key={choices[list].map((c) => `${c.id}:${c.label}:${c.active}`).join("|")}
            list={list}
            title={LIST_NAMES[list]}
            items={choices[list]}
          />
        </Card>
      ))}
    </>
  );
}
