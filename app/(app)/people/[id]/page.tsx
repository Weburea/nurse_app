import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/components/ui/status-label";
import { requireUser } from "@/lib/auth/session";
import { getPersonProfile } from "@/lib/db/people";

export const metadata: Metadata = { title: "Profile" };

export default function PersonPage({ params }: PageProps<"/people/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-64 rounded-card" />}>
      <Profile params={params} />
    </Suspense>
  );
}

/** A first, short profile. Prompt 9 adds health details, contacts, consent and visits. */
async function Profile({ params }: { params: PageProps<"/people/[id]">["params"] }) {
  const { id } = await params;
  const personId = z.guid().safeParse(id);
  if (!personId.success) notFound();

  const viewer = await requireUser();
  const person = await getPersonProfile(viewer, personId.data);
  if (!person) notFound();

  return (
    <>
      <PageHeader title={person.fullName} intro={person.kind === "staff" ? "Staff" : (person.className ?? "Pupil")} />
      <Card>
        <CardHeader title="Allergies" />
        {person.allergyStatus === "listed" && person.allergies.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {person.allergies.map((a) => (
              <StatusLabel key={a} tone="alert">{`Allergy: ${a}`}</StatusLabel>
            ))}
          </div>
        ) : person.allergyStatus === "none" ? (
          <StatusLabel tone="good">None</StatusLabel>
        ) : (
          <StatusLabel tone="waiting">Not recorded</StatusLabel>
        )}
      </Card>
    </>
  );
}
