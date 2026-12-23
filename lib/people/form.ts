import { z } from "zod";
import { CONSENT_MEDICINES } from "./display";

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export const GENOTYPES = ["AA", "AS", "AC", "SS", "SC"] as const;
export const VACCINES = [
  "MMR",
  "Meningitis",
  "Cholera",
  "Hepatitis",
  "Yellow Fever",
  "Tetanus",
  "Chicken Pox",
  "Polio",
  "BCG",
  "DPT",
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    .transform((v) => (v === "" ? null : v));

const blankToNull = <T extends z.ZodType>(schema: T) =>
  z.union([z.literal("").transform(() => null), schema]);

const phone = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^[+()\d\s-]+$/.test(v) && v.replace(/\D/g, "").length >= 7), "Enter a phone number")
  .transform((v) => (v === "" ? null : v));

const email = z
  .string()
  .trim()
  .refine((v) => v === "" || z.email().safeParse(v).success, "Enter an email like name@example.com")
  .transform((v) => (v === "" ? null : v.toLowerCase()));

const dateOfBirth = blankToNull(
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
    .refine((v) => v >= "1900-01-01" && v <= new Date().toISOString().slice(0, 10), "This date of birth is not possible"),
);

export const allergyInput = z.object({
  id: z.guid().optional(),
  substance: z.string().trim().min(1, "Enter what they are allergic to").max(100),
  reaction: optionalText(200),
});

export const contactInput = z
  .object({
    id: z.guid().optional(),
    fullName: z.string().trim().min(2, "Enter the contact's name").max(100),
    relation: optionalText(50),
    phone,
    email,
    isPrimary: z.boolean(),
  })
  .refine((c) => c.phone !== null || c.email !== null, { path: ["phone"], message: "Add a phone number or an email" });

const consentAnswer = z.enum(["allowed", "refused", "not_recorded"]);

export const personInput = z
  .object({
    kind: z.enum(["pupil", "staff"]),
    fullName: z.string().trim().min(2, "Enter the full name").max(100, "Use 100 characters or fewer"),
    sex: blankToNull(z.enum(["F", "M"])),
    dateOfBirth,
    className: optionalText(50),
    bloodGroup: blankToNull(z.enum([...BLOOD_GROUPS, "unknown"])),
    genotype: blankToNull(z.enum(GENOTYPES)),
    conditions: optionalText(1000),
    surgeries: optionalText(1000),
    dietaryNeeds: optionalText(1000),
    prescriptions: optionalText(1000),
    mobilityNeeds: optionalText(1000),
    menstruation: blankToNull(z.enum(["yes", "no", "not_applicable"])),
    allergyNotes: optionalText(1000),
    notebookNumber: optionalText(20),
    /** null: not recorded. [] : none. Our list, plus any other name written on the parent form. */
    vaccines: z.array(z.string().trim().min(1).max(60)).max(20).nullable(),
    allergyStatus: z.enum(["not_recorded", "none", "listed"]),
    allergies: z.array(allergyInput).max(20),
    contacts: z.array(contactInput).max(5),
    consents: z.record(z.enum(CONSENT_MEDICINES), consentAnswer),
    /** People with a similar name that the nurse confirmed are someone else. */
    confirmedDifferent: z.array(z.guid()).max(20),
  })
  .refine((p) => p.allergyStatus !== "listed" || p.allergies.length > 0, {
    path: ["allergies"],
    message: "Add at least one allergy, or choose None or Not recorded",
  })
  .refine((p) => p.allergyStatus === "listed" || p.allergies.length === 0, {
    path: ["allergies"],
    message: "Remove the listed allergies, or choose Listed",
  })
  .refine((p) => p.contacts.filter((c) => c.isPrimary).length <= 1, {
    path: ["contacts"],
    message: "Choose only one main contact",
  });

/** What the form sends: strings as typed, before cleaning. */
export type PersonFormValues = z.input<typeof personInput>;
export type PersonInput = z.output<typeof personInput>;

/** First message per field path, such as "fullName" or "contacts.0.phone". */
export function formErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
