import { z } from "zod";
import { CONSENT_MEDICINES } from "@/lib/people/display";
import { BLOOD_GROUPS, GENOTYPES } from "@/lib/people/form";

const text = (max: number) => z.string().trim().min(1).max(max).nullable();
const consent = z.enum(["allowed", "refused", "not_recorded"]);

/** One checked row, as sent by the browser. Everything is checked again here on the server. */
export const importPersonSchema = z
  .object({
    rowNumber: z.number().int().min(1).max(100_000),
    fullName: z.string().trim().min(2).max(100),
    sex: z.enum(["F", "M"]).nullable(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((v) => v >= "1900-01-01" && v <= new Date().toISOString().slice(0, 10))
      .nullable(),
    className: text(50),
    bloodGroup: z.enum([...BLOOD_GROUPS, "unknown"]).nullable(),
    genotype: z.enum(GENOTYPES).nullable(),
    conditions: text(1000),
    surgeries: text(1000),
    dietaryNeeds: text(1000),
    prescriptions: text(1000),
    mobilityNeeds: text(1000),
    menstruation: z.enum(["yes", "no", "not_applicable"]).nullable(),
    vaccines: z.array(z.string().trim().min(1).max(60)).max(20).nullable(),
    allergyStatus: z.enum(["not_recorded", "none", "listed"]),
    allergySubstance: text(100),
    allergyNotes: text(1000),
    parentName: text(100),
    parentEmail: z.email().max(200).nullable(),
    physicianName: text(100),
    physicianPhone: text(40),
    consents: z.record(z.enum(CONSENT_MEDICINES), consent),
    parentFormAt: z.iso.datetime({ offset: true }).nullable(),
    agreementsAccepted: z.boolean().nullable(),
    notebookNumber: text(20),
  })
  .refine((p) => p.allergyStatus !== "listed" || p.allergySubstance !== null, { path: ["allergySubstance"] })
  .refine((p) => (p.physicianName === null) === (p.physicianPhone === null), { path: ["physicianPhone"] });

export const importRequestSchema = z.object({
  people: z.array(importPersonSchema).min(1, "Choose at least one person to import").max(1000),
  schoolYear: z.string().regex(/^\d{4}\/\d{4}$/),
});

export type ImportRequest = z.infer<typeof importRequestSchema>;
