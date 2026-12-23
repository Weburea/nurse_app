import type { PersonProfile } from "@/lib/db/people";
import { CONSENT_MEDICINES, type ConsentAnswer } from "./display";
import { BLOOD_GROUPS, GENOTYPES, type PersonFormValues } from "./form";

type Consents = PersonFormValues["consents"];

function noConsents(): Consents {
  return Object.fromEntries(CONSENT_MEDICINES.map((m) => [m, "not_recorded"])) as Consents;
}

/** A new person: everything "not recorded" until someone records it. */
export function emptyPersonValues(): PersonFormValues {
  return {
    kind: "pupil",
    fullName: "",
    sex: "",
    dateOfBirth: "",
    className: "",
    bloodGroup: "",
    genotype: "",
    conditions: "",
    surgeries: "",
    dietaryNeeds: "",
    prescriptions: "",
    mobilityNeeds: "",
    menstruation: "",
    allergyNotes: "",
    notebookNumber: "",
    vaccines: null,
    allergyStatus: "not_recorded",
    allergies: [],
    contacts: [],
    consents: noConsents(),
    confirmedDifferent: [],
  };
}

const pick = <T extends string>(options: readonly T[], value: string | null): T | "" =>
  value && (options as readonly string[]).includes(value) ? (value as T) : "";

/** The saved profile, as the form's starting values. */
export function profileToValues(p: PersonProfile): PersonFormValues {
  const consents = noConsents();
  for (const c of p.consents) consents[c.medicine as keyof Consents] = c.answer as ConsentAnswer;
  return {
    kind: p.kind === "staff" ? "staff" : "pupil",
    fullName: p.fullName,
    sex: p.sex === "F" || p.sex === "M" ? p.sex : "",
    dateOfBirth: p.dateOfBirth ?? "",
    className: p.className ?? "",
    bloodGroup: p.bloodGroup === "unknown" ? "unknown" : pick(BLOOD_GROUPS, p.bloodGroup),
    genotype: pick(GENOTYPES, p.genotype),
    conditions: p.conditions ?? "",
    surgeries: p.surgeries ?? "",
    dietaryNeeds: p.dietaryNeeds ?? "",
    prescriptions: p.prescriptions ?? "",
    mobilityNeeds: p.mobilityNeeds ?? "",
    menstruation:
      p.menstruation === "yes" || p.menstruation === "no" || p.menstruation === "not_applicable" ? p.menstruation : "",
    allergyNotes: p.allergyNotes ?? "",
    notebookNumber: p.notebookNumber ?? "",
    vaccines: p.vaccines,
    allergyStatus: p.allergyStatus === "none" || p.allergyStatus === "listed" ? p.allergyStatus : "not_recorded",
    allergies: p.allergies.map((a) => ({ id: a.id, substance: a.substance, reaction: a.reaction ?? "" })),
    contacts: p.contacts.map((c) => ({
      id: c.id,
      fullName: c.fullName,
      relation: c.relation ?? "",
      phone: c.phone ?? "",
      email: c.email ?? "",
      isPrimary: c.isPrimary,
    })),
    consents,
    confirmedDifferent: [],
  };
}
