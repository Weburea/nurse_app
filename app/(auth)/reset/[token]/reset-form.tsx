"use client";

import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { resetPasswordAction } from "./actions";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  const errors = state?.errors ?? {};

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="token" value={token} />
      <TextField
        id="password"
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters. A short sentence is easy to remember."
        state={errors.password ? "error" : "normal"}
        message={errors.password}
        required
      />
      <TextField
        id="confirm"
        name="confirm"
        label="Type the new password again"
        type="password"
        autoComplete="new-password"
        state={errors.confirm ? "error" : "normal"}
        message={errors.confirm}
        required
      />
      {errors.form && (
        <p role="alert" className="flex items-start gap-2 rounded-control bg-alert-soft p-3 text-label font-medium text-alert">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {errors.form}
        </p>
      )}
      <Button type="submit" fullWidth loading={pending}>
        {pending ? "Saving" : "Save new password"}
      </Button>
    </form>
  );
}
