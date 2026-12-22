"use client";

import { useState, useTransition } from "react";
import { LogOut, MonitorSmartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { signOutEverywhere, signOutHere } from "@/lib/auth/sign-out-actions";

export function SignOutButtons() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Button
        variant="secondary"
        loading={pending}
        onClick={() => startTransition(() => signOutHere())}
        icon={<LogOut aria-hidden className="size-5" />}
      >
        Sign out
      </Button>
      <Button
        variant="danger"
        onClick={() => setConfirmOpen(true)}
        icon={<MonitorSmartphone aria-hidden className="size-5" />}
      >
        Sign out of all devices
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => startTransition(() => signOutEverywhere())}
        title="Sign out of all devices?"
        text="Use this if a phone is lost or someone else may know your password. Every phone and computer, including this one, will need the password again."
        confirmLabel="Sign out everywhere"
        confirmVariant="danger"
      />
    </div>
  );
}
