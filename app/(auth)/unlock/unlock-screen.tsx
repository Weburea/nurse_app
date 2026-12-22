"use client";

import { useRouter } from "next/navigation";
import { UnlockForm } from "@/components/unlock-form";

export function UnlockScreen({ next }: { next: string }) {
  const router = useRouter();
  return (
    <UnlockForm
      onUnlocked={() => {
        router.replace(next);
        router.refresh();
      }}
    />
  );
}
