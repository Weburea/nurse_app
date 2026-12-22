"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { HomeScreenGuide } from "@/components/home-screen-guide";
import { PinInput } from "@/components/pin-input";
import { Button } from "@/components/ui/button";
import { setPinAction } from "@/lib/auth/pin-actions";

type Step = "choose" | "confirm" | "home-screen";

export function SetupPinFlow() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("choose");
  const [first, setFirst] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  useEffect(() => input.current?.focus(), [step]);

  function next(value: string) {
    if (step === "choose") {
      setFirst(value);
      setPin("");
      setError(undefined);
      setStep("confirm");
      return;
    }
    startTransition(async () => {
      const result = await setPinAction(first, value);
      if (result.ok) {
        setStep("home-screen");
        return;
      }
      if (result.signedOut) router.replace("/sign-in");
      setFirst("");
      setPin("");
      setError(result.message);
      setStep("choose");
    });
  }

  if (step === "home-screen") {
    return (
      <div className="flex flex-col gap-6">
        <p role="status" className="rounded-control bg-good-soft p-3 text-label font-medium text-good">
          Your PIN is set. Use it to unlock the app after 10 minutes without use.
        </p>
        <HomeScreenGuide />
        <Button fullWidth onClick={() => router.replace("/today")} icon={<ArrowRight aria-hidden className="size-5" />}>
          Continue to the app
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-muted">
        {step === "choose"
          ? "Choose a 6-number PIN. You will use it to unlock the app quickly, instead of your password. Avoid easy ones like 123456."
          : "Type the same PIN again to check it."}
      </p>
      <PinInput
        key={step}
        ref={input}
        id="new-pin"
        label={step === "choose" ? "New PIN" : "Same PIN again"}
        value={pin}
        onChange={setPin}
        onComplete={next}
        error={error}
        disabled={pending}
      />
      <Button fullWidth loading={pending} disabled={pin.length !== 6} onClick={() => next(pin)}>
        {step === "choose" ? "Next" : "Save PIN"}
      </Button>
    </div>
  );
}
