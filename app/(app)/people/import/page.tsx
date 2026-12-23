import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { History } from "lucide-react";
import { AppLoading } from "@/components/app-loading";
import { PageHeader } from "@/components/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/components/ui/status-label";
import { requireRole } from "@/lib/auth/session";
import { listImports } from "@/lib/db/imports";
import { schoolYear } from "@/lib/people/display";
import { formatDateTime } from "@/lib/time";
import { ImportWizard } from "./import-wizard";
import { UndoImportButton } from "./undo-import-button";

export const metadata: Metadata = { title: "Import from the parent form" };

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Import from the parent form" intro="Add many pupils at once from the Google Form answers." />
      <Suspense fallback={<AppLoading />}>
        <Wizard />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-32 rounded-card" />}>
        <RecentImports />
      </Suspense>
    </>
  );
}

/** Consent answers belong to a school year: this one, or the next one starting in September. */
async function Wizard() {
  await io();
  const now = schoolYear();
  const next = now.replace(/^(\d{4})\/(\d{4})$/, (_, a: string, b: string) => `${Number(a) + 1}/${Number(b) + 1}`);
  return <ImportWizard schoolYears={[now, next]} />;
}

async function RecentImports() {
  const nurse = await requireRole("nurse");
  const imports = await listImports(nurse);
  if (imports.length === 0) return null;

  return (
    <Card>
      <CardHeader title="Recent imports" icon={<History />} />
      <ul className="flex flex-col gap-3">
        {imports.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-strip p-3">
            <span className="flex flex-col">
              <span className="text-body font-semibold text-ink">
                {i.peopleCount === 1 ? "1 person" : `${i.peopleCount} people`}
              </span>
              <span className="text-label text-muted">
                {formatDateTime(i.createdAt)} by {i.createdBy}
              </span>
            </span>
            {i.undoneAt ? (
              <StatusLabel tone="neutral">Undone</StatusLabel>
            ) : i.visitsSince > 0 ? (
              <span className="text-label text-muted">Visits logged since, so it cannot be undone as a whole</span>
            ) : (
              <UndoImportButton batchId={i.id} count={i.peopleCount} />
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
