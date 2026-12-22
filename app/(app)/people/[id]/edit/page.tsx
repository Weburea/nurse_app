import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AppLoading } from "@/components/app-loading";
import { PageHeader } from "@/components/page-header";
import { PersonForm } from "@/components/people/person-form";
import { requireUser } from "@/lib/auth/session";
import { getPersonProfile } from "@/lib/db/people";
import { profileToValues } from "@/lib/people/form-values";

export const metadata: Metadata = { title: "Edit person" };

export default function EditPersonPage({ params }: PageProps<"/people/[id]/edit">) {
  return (
    <Suspense fallback={<AppLoading />}>
      <EditPerson params={params} />
    </Suspense>
  );
}

async function EditPerson({ params }: { params: PageProps<"/people/[id]/edit">["params"] }) {
  const { id } = await params;
  const personId = z.guid().safeParse(id);
  if (!personId.success) notFound();
  const viewer = await requireUser();
  const person = await getPersonProfile(viewer, personId.data);
  if (!person) notFound();

  return (
    <>
      <PageHeader title={`Edit ${person.fullName}`} intro="Every change is kept in the history, with your name and the time." />
      <PersonForm personId={person.id} initial={profileToValues(person)} schoolYear={person.schoolYear} />
    </>
  );
}
