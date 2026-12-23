import type { ConsentAnswer } from "@/lib/people/display";
import { CONSENT_MEDICINES } from "@/lib/people/display";
import {
  meansNone,
  meansYes,
  readBloodGroup,
  readConditions,
  readConsents,
  readGenotype,
  readInhaler,
  readMenstruation,
  readSex,
  readVaccines,
  readYesNo,
  type BloodGroup,
} from "./answers";
import type { ColumnMap, FieldKey } from "./columns";
import { longDate, parseDate, parseTimestamp, type DateOrder } from "./dates";

export type Issue = { level: "error" | "warning" | "note"; message: string };

export type ImportPerson = {
  rowNumber: number;
  fullName: string;
  sex: "F" | "M" | null;
  dateOfBirth: string | null;
  className: string | null;
  bloodGroup: BloodGroup | null;
  genotype: string | null;
  conditions: string | null;
  surgeries: string | null;
  dietaryNeeds: string | null;
  prescriptions: string | null;
  mobilityNeeds: string | null;
  menstruation: "yes" | "no" | "not_applicable" | null;
  vaccines: string[] | null;
  allergyStatus: "not_recorded" | "none" | "listed";
  allergySubstance: string | null;
  allergyNotes: string | null;
  parentName: string | null;
  parentEmail: string | null;
  physicianName: string | null;
  physicianPhone: string | null;
  consents: Record<(typeof CONSENT_MEDICINES)[number], ConsentAnswer>;
  parentFormAt: string | null;
  agreementsAccepted: boolean | null;
  notebookNumber: string | null;
};

export type BuiltRow = { person: ImportPerson; issues: Issue[]; blanks: number };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function buildRow(cells: string[], rowNumber: number, map: ColumnMap, order: DateOrder): BuiltRow {
  const issues: Issue[] = [];
  let blanks = 0;
  const get = (key: FieldKey) => {
    const value = map[key] >= 0 ? (cells[map[key]] ?? "").trim() : "";
    if (map[key] >= 0 && !value) blanks++;
    return value;
  };
  const warn = (message: string) => issues.push({ level: "warning", message });

  const fullName = get("fullName").replace(/\s+/g, " ").slice(0, 100);
  if (fullName.length < 2) issues.push({ level: "error", message: "No name. Type the name or skip this row." });

  const sexValue = readSex(get("sex"));
  if (sexValue === "unclear") warn(`Gender "${get("sex")}" is unclear. Saved as Not recorded.`);

  const dob = parseDate(get("dateOfBirth"), order);
  if (dob.status === "impossible") issues.push({ level: "error", message: `Date of birth "${dob.text}" is not possible. Fix it or leave it blank.` });
  if (dob.status === "unreadable") issues.push({ level: "error", message: `Date of birth "${dob.text}" cannot be read. Fix it or leave it blank.` });
  if (dob.status === "ok") issues.push({ level: "note", message: `Born ${longDate(dob.iso)}` });

  const blood = readBloodGroup(get("bloodGroup"));
  if (blood === "unclear") warn(`Blood group "${get("bloodGroup")}" is unclear. Saved as Not recorded.`);
  const genotype = readGenotype(get("genotype"));
  if (genotype === "unclear") warn(`Genotype "${get("genotype")}" is unclear. Saved as Not recorded.`);

  const surgery = readYesNo(get("surgery"), "Yes, details not given on the form");
  if (surgery.unclear) warn("Past surgery answer is unclear. Saved as written.");
  const dietary = readYesNo(get("dietary"), "Yes, details not given on the form");
  if (dietary.unclear) warn("Dietary needs answer is unclear. Saved as written.");
  const mobility = readYesNo(get("mobility"), "Yes, could slow evacuation");
  if (mobility.unclear) warn("Mobility answer is unclear. Saved as written.");

  // Prescriptions: the yes/no answer and the details box.
  const rxAnswer = get("prescriptionsAnswer");
  const rxDetails = get("prescriptionDetails");
  let prescriptions: string | null = null;
  if (rxDetails && !meansNone(rxDetails)) prescriptions = rxDetails.slice(0, 1000);
  else if (rxAnswer && meansYes(rxAnswer)) {
    prescriptions = "Yes, details not given on the form";
    warn("Takes prescription medicine, but no details were given.");
  } else if (rxAnswer || rxDetails) prescriptions = "None";

  // Allergies: the parent's own words are kept as allergy notes.
  const allergyAnswer = get("allergiesAnswer");
  const allergyDetails = get("allergyDetails");
  const detailsGiven = allergyDetails !== "" && !meansNone(allergyDetails);
  let allergyStatus: ImportPerson["allergyStatus"] = "not_recorded";
  let allergySubstance: string | null = null;
  if (meansYes(allergyAnswer) || (!allergyAnswer && detailsGiven)) {
    allergyStatus = "listed";
    allergySubstance = detailsGiven ? allergyDetails.slice(0, 100) : "Allergy, details not given";
    if (!detailsGiven) warn("Has allergies, but no details were given. Ask the parent.");
  } else if (allergyAnswer && meansNone(allergyAnswer)) {
    allergyStatus = "none";
    if (detailsGiven) {
      allergyStatus = "listed";
      allergySubstance = allergyDetails.slice(0, 100);
      warn("The answer says no allergies, but details were written. Saved as an allergy to be safe. Check it.");
    }
  } else if (allergyAnswer) {
    warn(`Allergy answer "${allergyAnswer}" is unclear. Saved as Not recorded.`);
  }

  const menstruation = readMenstruation(get("menstruation"));
  if (menstruation === "unclear") warn("Menstruation answer is unclear. Saved as Not recorded.");

  const consents = readConsents(get("consents"));
  const inhaler = readInhaler(get("asthma"));
  consents["Emergency asthma inhaler"] = inhaler.answer;
  if (inhaler.unclear) warn(`Asthma inhaler answer is unclear: "${inhaler.note}". Saved as Not recorded.`);

  let conditions = readConditions(get("conditions"), get("conditionDetails"));
  if (inhaler.note && !inhaler.unclear && !/asthma/i.test(conditions ?? "")) {
    conditions = conditions && conditions !== "None" ? `${conditions}. ${inhaler.note}` : inhaler.note;
  }

  const parentEmail = get("parentEmail");
  if (parentEmail && !EMAIL.test(parentEmail)) warn(`Parent's email "${parentEmail}" does not look right. Not saved.`);
  const parentName = get("parentName");

  const physicianName = get("physicianName");
  const physicianPhone = get("physicianPhone");
  const hasPhysician = physicianName !== "" && !meansNone(physicianName);
  const phoneOk = physicianPhone.replace(/\D/g, "").length >= 7;
  if (hasPhysician && !phoneOk) warn("Physician named but no phone number, so they are not added as a contact.");

  const agreementCells = map.agreements.map((i) => (cells[i] ?? "").trim());
  const agreementsAccepted =
    agreementCells.length === 0 || agreementCells.every((c) => !c) ? null : agreementCells.every((c) => /read and understood/i.test(c));

  const timestamp = get("timestamp");
  const parentFormAt = timestamp ? parseTimestamp(timestamp, order) : null;

  const vaccines = readVaccines(get("vaccines"));

  return {
    person: {
      rowNumber,
      fullName,
      sex: sexValue === "unclear" ? null : sexValue,
      dateOfBirth: dob.status === "ok" ? dob.iso : null,
      className: get("className").slice(0, 50) || null,
      bloodGroup: blood === "unclear" ? null : blood,
      genotype: genotype === "unclear" ? null : genotype,
      conditions,
      surgeries: surgery.text,
      dietaryNeeds: dietary.text,
      prescriptions,
      mobilityNeeds: mobility.text,
      menstruation: menstruation === "unclear" ? null : menstruation,
      vaccines,
      allergyStatus,
      allergySubstance,
      allergyNotes: detailsGiven ? allergyDetails.slice(0, 1000) : null,
      parentName: parentName ? parentName.slice(0, 100) : null,
      parentEmail: parentEmail && EMAIL.test(parentEmail) ? parentEmail.toLowerCase() : null,
      physicianName: hasPhysician && phoneOk ? physicianName.slice(0, 100) : null,
      physicianPhone: hasPhysician && phoneOk ? physicianPhone.slice(0, 40) : null,
      consents,
      parentFormAt,
      agreementsAccepted,
      notebookNumber: get("notebookNumber").slice(0, 20) || null,
    },
    issues,
    blanks,
  };
}

/** Names that appear more than once in the same file. */
export function repeatsInFile(rows: BuiltRow[], lookAlike: (a: string, b: string) => boolean): Map<number, number[]> {
  const repeats = new Map<number, number[]>();
  rows.forEach((a, i) => {
    rows.forEach((b, j) => {
      if (i !== j && a.person.fullName && lookAlike(a.person.fullName, b.person.fullName)) {
        repeats.set(a.person.rowNumber, [...(repeats.get(a.person.rowNumber) ?? []), b.person.rowNumber]);
      }
    });
  });
  return repeats;
}
