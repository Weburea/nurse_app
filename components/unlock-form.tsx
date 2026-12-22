"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { unlockAction } from "@/lib/auth/pin-actions";
import { signOutHere } from "@/lib/auth/sign-out-actions";
import { PinInput } from "./pin-input";

type UnlockFormProps = {
  /** Called after the right PIN, with the time until the next lock. */
  onUnlocked: (lockInMs: number) => void;
};

export function UnlockForm({ onUnlocked }: UnlockFormProps) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  useEffect(() => input.current?.focus(), []);

  function submit(value: string) {
    startTransition(async () => {
      const result = await unlockAction(value);
      if (result.ok) {
        setError(undefined);
        onUnlocked(result.lockInMs);
        return;
      }
      setPin("");
      if ("signedOut" in result) {
        router.replace("/sign-in?notice=pin-limit");
        return;
      }
      setError(result.message);
      input.current?.focus();
    });
  }

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-navy text-white">
        <LockKeyhole className="size-7" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-title font-semibold text-ink">Locked</h2>
        <p className="text-body text-muted">For privacy, the app locks after 10 minutes without use.</p>
      </div>
      <PinInput
        ref={input}
        id="unlock-pin"
        label="Enter your PIN"
        value={pin}
        onChange={setPin}
        onComplete={submit}
        error={error}
        disabled={pending}
      />
      <Button fullWidth loading={pending} disabled={pin.length !== 6} onClick={() => submit(pin)}>
        Unlock
      </Button>
      <Button variant="quiet" onClick={() => startTransition(() => signOutHere())}>
        Forgot your PIN? Use your password instead
      </Button>
    </div>
  );
}
