import type { Metadata } from "next";
import { Suspense } from "react";
import { LinkProblem } from "@/components/link-problem";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { checkLink } from "@/lib/auth/links";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Create your account" };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <Card className="flex flex-col gap-5">
      <h1 className="text-title font-semibold text-ink">Create your account</h1>
      <Suspense fallback={<Skeleton className="h-80" />}>
        <InviteBody params={params} />
      </Suspense>
    </Card>
  );
}

async function InviteBody({ params }: { params: PageProps<"/invite/[token]">["params"] }) {
  const { token } = await params;
  const check = await checkLink(token, "invite");
  if (!check.ok) return <LinkProblem problem={check.problem} />;

  return (
    <>
      <p className="text-body text-muted">
        You have been invited to the School Nurse app
        {check.link.role === "head" ? " as head of department, to read reports" : ""}. This link works once.
      </p>
      <InviteForm token={token} />
    </>
  );
}
