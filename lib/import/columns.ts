/** The details we can read from the parent form, with the words that usually appear in its question. */
export const IMPORT_FIELDS = [
  { key: "fullName", label: "Child's name", match: [/child'?s.*name|student.*name|pupil.*name|full name/i], required: true },
  { key: "sex", label: "Gender", match: [/gender|\bsex\b/i] },
  { key: "dateOfBirth", label: "Date of birth", match: [/date of birth|\bdob\b|birth ?date/i] },
  { key: "className", label: "Class", match: [/\bclass\b/i] },
  { key: "parentName", label: "Parent or guardian's name", match: [/(parent|guardian).*name|name.*(parent|guardian)/i] },
  { key: "parentEmail", label: "Parent's email", match: [/^e-?mail/i, /email address/i] },
  { key: "bloodGroup", label: "Blood group", match: [/blood/i] },
  { key: "genotype", label: "Genotype", match: [/genotype/i] },
  { key: "conditions", label: "Conditions", match: [/diagnosis|diagnosed for|conditions\?/i] },
  { key: "conditionDetails", label: "Condition details", match: [/further details|provide.*details here/i] },
  { key: "vaccines", label: "Immunisations", match: [/immuni[sz]|vaccin/i] },
  { key: "surgery", label: "Past surgery", match: [/surgery/i] },
  { key: "prescriptionsAnswer", label: "Takes prescription medicine", match: [/take any prescription/i] },
  { key: "prescriptionDetails", label: "Prescription details", match: [/details of current prescriptions|prescriptions and their purposes/i] },
  { key: "allergiesAnswer", label: "Has allergies", match: [/have any allergies|allergies that/i] },
  { key: "allergyDetails", label: "Allergy details", match: [/details of allergies/i] },
  { key: "dietary", label: "Dietary needs", match: [/dietary/i] },
  { key: "mobility", label: "Mobility", match: [/mobility|evacuation/i] },
  { key: "menstruation", label: "Menstruation", match: [/menstruat/i] },
  { key: "physicianName", label: "Physician's name", match: [/name of physician|physician'?s name/i] },
  { key: "physicianPhone", label: "Physician's phone", match: [/(telephone|phone).*physician|physician.*(telephone|phone)/i] },
  { key: "consents", label: "Medicine consent", match: [/non-prescription|consent to the school nurse providing/i] },
  { key: "asthma", label: "Emergency asthma inhaler", match: [/asthma/i] },
  { key: "timestamp", label: "Date the form was sent", match: [/^timestamp/i] },
  { key: "notebookNumber", label: "Notebook number", match: [/^s\/?n$|serial/i] },
] as const;

export type FieldKey = (typeof IMPORT_FIELDS)[number]["key"];

/** Which file column holds each field (-1: not in this file), plus the agreement columns. */
export type ColumnMap = Record<FieldKey, number> & { agreements: number[] };

const AGREED = /read and understood/i;

/** First guess at the matching, which the nurse can change. Each column is used once. */
export function guessColumns(headers: string[], rows: string[][]): ColumnMap {
  const used = new Set<number>();
  const map = { agreements: [] as number[] } as unknown as ColumnMap;

  // Agreement columns are recognised by their answers, not their long questions.
  headers.forEach((_, i) => {
    const answers = rows.map((r) => r[i]).filter(Boolean);
    if (answers.length > 0 && answers.every((a) => AGREED.test(a))) {
      map.agreements.push(i);
      used.add(i);
    }
  });

  for (const field of IMPORT_FIELDS) {
    const index = headers.findIndex((h, i) => !used.has(i) && field.match.some((re) => re.test(h)));
    map[field.key] = index;
    if (index >= 0) used.add(index);
  }
  return map;
}
