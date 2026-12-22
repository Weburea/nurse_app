import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { AppLoading } from "@/components/app-loading";
import { PageHeader } from "@/components/page-header";
import { PersonForm } from "@/components/people/person-form";
import { schoolYear } from "@/lib/people/display";
import { emptyPersonValues } from "@/lib/people/form-values";

export const metadata: Metadata = { title: "Add person" };

/** The People layout has already checked this is the nurse. */
export default function NewPersonPage() {
  return (
    <>
      <PageHeader title="Add person" intro="Only the name is needed now. Add the rest when you have it." />
      <Suspense fallback={<AppLoading />}>
        <NewPersonForm />
      </Suspense>
    </>
  );
}

/** The school year depends on today's date, so it is worked out per request. */
async function NewPersonForm() {
  await io();
  return <PersonForm personId={null} initial={emptyPersonValues()} schoolYear={schoolYear()} />;
}
