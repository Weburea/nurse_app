import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { safeNextPath } from "@/lib/auth/next-path";
import { getAccess } from "@/lib/auth/session";
import { UnlockScreen } from "./unlock-screen";

export const metadata: Metadata = { title: "Unlock" };

/** Reached when the server finds this device locked, for example after a refresh. */
export default function UnlockPage({ searchParams }: PageProps<"/unlock">) {
  return (
    <Card className="flex flex-col gap-5">
      <Suspense fallback={<Skeleton className="h-80" />}>
        <UnlockGate searchParams={searchParams} />
      </Suspense>
    </Card>
  );
}

async function UnlockGate({ searchParams }: { searchParams: PageProps<"/unlock">["searchParams"] }) {
  const { next } = await searchParams;
  const goTo = safeNextPath(typeof next === "string" ? next : null);
  const access = await getAccess();
  if (access.status === "signed-out") redirect("/sign-in");
  if (access.status === "needs-pin") redirect("/setup-pin");
  if (access.status === "ok") redirect(goTo);
  return <UnlockScreen next={goTo} />;
}
