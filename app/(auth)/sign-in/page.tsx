import type { Metadata } from "next";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <Card className="flex flex-col gap-5">
      <h1 className="text-title font-semibold text-ink">Sign in</h1>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <SignInForm />
      </Suspense>
      <p className="text-label text-muted">
        Forgotten your password? The school nurse can make a reset link for you. Nurses, ask the person who set up
        the app.
      </p>
    </Card>
  );
}
