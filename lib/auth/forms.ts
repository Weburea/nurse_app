import { z } from "zod";
import { MIN_PASSWORD_LENGTH } from "./config";

export const passwordRules = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`)
  .max(128, "Use 128 characters or fewer");

export const newPasswordForm = z
  .object({
    token: z.string().min(20).max(200),
    password: passwordRules,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The two passwords are not the same" });

export const inviteForm = z
  .object({
    token: z.string().min(20).max(200),
    name: z.string().trim().min(2, "Enter your full name").max(80, "Use 80 characters or fewer"),
    email: z.email("Enter an email address like name@example.com").max(200),
    password: passwordRules,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The two passwords are not the same" });

export type FieldErrors = Partial<Record<"name" | "email" | "password" | "confirm" | "form", string>>;

/** First message per field, ready to show under each input. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if ((key === "name" || key === "email" || key === "password" || key === "confirm") && !out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}

export const LINK_PROBLEMS = {
  "not-found": "This link is not valid. Check that the whole link was copied, or ask for a new one.",
  used: "This link has already been used. Each link works once. Ask for a new one if you need it.",
  expired: "This link has expired. Ask for a new one.",
} as const;
