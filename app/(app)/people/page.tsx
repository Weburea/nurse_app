import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Upload, UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ListTable, type Column } from "@/components/ui/list-table";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/components/ui/status-label";
import { requireUser } from "@/lib/auth/session";
import { listClasses, listPeople, type PeopleFilter, type PersonRow } from "@/lib/db/people";
import { allergySummary } from "@/lib/people/display";
import { PeopleFilters } from "./people-filters";

export const metadata: Metadata = { title: "People" };

type Search = PageProps<"/people">["searchParams"];

export default function PeoplePage({ searchParams }: PageProps<"/people">) {
  return (
    <>
      <PageHeader
        title="People"
        intro="Pupils and staff, with their allergies, contacts and medicine consent."
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <LinkButton href="/people/new" icon={<UserPlus aria-hidden className="size-5" />}>
              Add person
            </LinkButton>
            <LinkButton href="/people/import" variant="secondary" icon={<Upload aria-hidden className="size-5" />}>
              Import
            </LinkButton>
          </div>
        }
      />
      <Suspense fallback={<Skeleton className="h-32 rounded-card" />}>
        <Filters />
      </Suspense>
      <Suspense fallback={<ListLoading />}>
        <PeopleList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Filters() {
  const viewer = await requireUser();
  return (
    <Card>
      <PeopleFilters classes={await listClasses(viewer)} />
    </Card>
  );
}

function ListLoading() {
  return (
    <Loading label="Loading people">
      <div className="flex flex-col gap-2">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-20 rounded-card" />
        ))}
      </div>
    </Loading>
  );
}

const columns: Column<PersonRow>[] = [
  {
    key: "name",
    header: "Name",
    primary: true,
    cell: (p) => (
      <Link href={`/people/${p.id}`} className="inline-flex min-h-11 items-center text-navy underline-offset-4 hover:underline">
        {p.fullName}
      </Link>
    ),
  },
  { key: "who", header: "Pupil or staff", cell: (p) => (p.kind === "staff" ? "Staff" : (p.className ?? "Pupil")) },
  {
    key: "allergies",
    header: "Allergies",
    cell: (p) => {
      const summary = allergySummary(
        p.allergyStatus,
        p.allergyNames.map((substance) => ({ substance, reaction: null })),
      );
      return <StatusLabel tone={summary.tone}>{summary.text}</StatusLabel>;
    },
  },
  {
    key: "status",
    header: "Status",
    cell: (p) => (p.active ? <StatusLabel tone="good">At school</StatusLabel> : <StatusLabel tone="neutral">Left</StatusLabel>),
  },
];

async function PeopleList({ searchParams }: { searchParams: Search }) {
  const viewer = await requireUser();
  const params = await searchParams;
  const text = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : undefined);
  const kind = text("kind");
  const filter: PeopleFilter = {
    q: text("q")?.slice(0, 100),
    kind: kind === "pupil" || kind === "staff" ? kind : undefined,
    className: text("class")?.slice(0, 50),
    showLeft: text("left") === "1",
  };
  const rows = await listPeople(viewer, filter);
  const filtered = Boolean(filter.q || filter.kind || filter.className);

  if (rows.length === 0) {
    return (
      <Card>
        {filtered ? (
          <EmptyState
            icon={<Users />}
            title="Nobody matches"
            text="Check the spelling, or clear the search and filters."
          />
        ) : (
          <EmptyState
            icon={<Users />}
            title="No people yet"
            text="Import pupils from the parent form, or add people one at a time."
            action={
              <div className="flex flex-col gap-2 sm:flex-row">
                <LinkButton href="/people/import" icon={<Upload aria-hidden className="size-5" />}>
                  Import from the parent form
                </LinkButton>
                <LinkButton href="/people/new" variant="secondary" icon={<UserPlus aria-hidden className="size-5" />}>
                  Add person
                </LinkButton>
              </div>
            }
          />
        )}
      </Card>
    );
  }

  return (
    <Card>
      <p className="mb-3 text-label text-muted" role="status">
        {rows.length === 1 ? "1 person" : `${rows.length} people`}
      </p>
      <ListTable caption="People" columns={columns} rows={rows} rowKey={(p) => p.id} />
    </Card>
  );
}
