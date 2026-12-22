import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getAccess } from "@/lib/auth/session";
import { SetupPinFlow } from "./setup-pin-flow";

export const metadata: Metadata = { title: "Set your PIN" };

export default function SetupPinPage() {
  return (
    <Card className="flex flex-col gap-5">
      <h1 className="text-title font-semibold text-ink">Set your PIN</h1>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <SetupPinGate />
      </Suspense>
    </Card>
  );
}

/** Only for someone signed in who has no PIN yet. Checked on the server. */
async function SetupPinGate() {
  const access = await getAccess();
  if (access.status === "signed-out") redirect("/sign-in");
  if (access.status !== "needs-pin") redirect("/today");
  return <SetupPinFlow />;
}
