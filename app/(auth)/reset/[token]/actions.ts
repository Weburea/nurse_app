"use server";

import { redirect } from "next/navigation";
import { fieldErrors, LINK_PROBLEMS, newPasswordForm, type FieldErrors } from "@/lib/auth/forms";
import { resetPassword } from "@/lib/auth/links";

export type ResetState = { errors: FieldErrors } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function resetPasswordAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  const parsed = newPasswordForm.safeParse({
    token: text(form, "token"),
    password: text(form, "password"),
    confirm: text(form, "confirm"),
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  const result = await resetPassword(parsed.data);
  if (!result.ok) return { errors: { form: LINK_PROBLEMS[result.problem] } };
  redirect("/sign-in?notice=reset");
}
