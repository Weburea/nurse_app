import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { AppLoading } from "@/components/app-loading";
import { PageHeader } from "@/components/page-header";
import { NewVisitForm } from "@/components/visits/new-visit-form";
import { requireRole } from "@/lib/auth/session";
import { getQuickChoices } from "@/lib/db/quick-choices";
import { getVisitPerson } from "@/lib/db/visits";

export const metadata: Metadata = { title: "New visit" };

export default function NewVisitPage({ searchParams }: PageProps<"/visits/new">) {
  return (
    <>
      <PageHeader title="New visit" />
      <Suspense fallback={<AppLoading />}>
        <NewVisit searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** ?person=<id> starts with that person chosen, for example from their profile. */
async function NewVisit({ searchParams }: { searchParams: PageProps<"/visits/new">["searchParams"] }) {
  const nurse = await requireRole("nurse");
  const { person } = await searchParams;
  const personId = z.guid().safeParse(person);
  const [choices, initialPerson] = await Promise.all([
    getQuickChoices(nurse),
    personId.success ? getVisitPerson(nurse, personId.data) : Promise.resolve(null),
  ]);
  return <NewVisitForm choices={choices} initialPerson={initialPerson} />;
}
