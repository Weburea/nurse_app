"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { authClient } from "@/lib/auth/client";
import { safeNextPath } from "@/lib/auth/next-path";

const NOTICES: Record<string, string> = {
  welcome: "Your account is ready. Sign in with the email and password you just chose.",
  reset: "Your password has been changed. Sign in with the new one.",
  "signed-out": "You have been signed out.",
  "signed-out-all": "You have been signed out on every device.",
  "pin-limit": "Too many wrong PINs. For safety, sign in with your password. You can then use your PIN again.",
};

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const notice = NOTICES[params.get("notice") ?? ""];
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);

    // Goes through /api/auth/sign-in/email, where repeated tries are slowed down.
    const { error: failed } = await authClient.signIn.email({
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    });

    if (failed) {
      setBusy(false);
      setError(
        failed.status === 429
          ? "Too many tries. Please wait 5 minutes, then try again."
          : "The email or password is not right. Check both and try again.",
      );
      return;
    }
    router.replace(safeNextPath(params.get("next")));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      {notice && (
        <p role="status" className="flex items-start gap-2 rounded-control bg-good-soft p-3 text-label text-good">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
          {notice}
        </p>
      )}
      <TextField id="email" name="email" label="Email" type="email" autoComplete="username" inputMode="email" required />
      <div className="flex flex-col gap-2">
        <TextField
          id="password"
          name="password"
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start text-label text-ink">
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(e) => setShowPassword(e.currentTarget.checked)}
            className="size-5 accent-navy"
          />
          Show password
        </label>
      </div>
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-control bg-alert-soft p-3 text-label font-medium text-alert">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      <Button type="submit" fullWidth loading={busy}>
        {busy ? "Signing in" : "Sign in"}
      </Button>
    </form>
  );
}
