"use server";

import { redirect } from "next/navigation";
import { fieldErrors, inviteForm, LINK_PROBLEMS, type FieldErrors } from "@/lib/auth/forms";
import { acceptInvite } from "@/lib/auth/links";

export type InviteState = { errors: FieldErrors; values: { name: string; email: string } } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function acceptInviteAction(_prev: InviteState, form: FormData): Promise<InviteState> {
  const values = { name: text(form, "name"), email: text(form, "email") };
  const parsed = inviteForm.safeParse({
    token: text(form, "token"),
    ...values,
    password: text(form, "password"),
    confirm: text(form, "confirm"),
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  const result = await acceptInvite(parsed.data);
  if (!result.ok) {
    const message =
      result.problem === "email-taken"
        ? "This email already has an account. Sign in instead, or use a different email."
        : LINK_PROBLEMS[result.problem];
    return { errors: { form: message }, values };
  }
  redirect("/sign-in?notice=welcome");
}
