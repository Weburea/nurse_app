import type { Metadata } from "next";
import { Suspense } from "react";
import { LinkProblem } from "@/components/link-problem";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { checkLink } from "@/lib/auth/links";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPage({ params }: PageProps<"/reset/[token]">) {
  return (
    <Card className="flex flex-col gap-5">
      <h1 className="text-title font-semibold text-ink">Choose a new password</h1>
      <Suspense fallback={<Skeleton className="h-56" />}>
        <ResetBody params={params} />
      </Suspense>
    </Card>
  );
}

async function ResetBody({ params }: { params: PageProps<"/reset/[token]">["params"] }) {
  const { token } = await params;
  const check = await checkLink(token, "reset");
  if (!check.ok) return <LinkProblem problem={check.problem} />;

  return (
    <>
      <p className="text-body text-muted">
        This link works once. After saving, you will be signed out on every device and can sign in with the new
        password.
      </p>
      <ResetForm token={token} />
    </>
  );
}
