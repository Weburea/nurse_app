import { CONSENT_MEDICINES, type ConsentAnswer } from "@/lib/people/display";
import { BLOOD_GROUPS, GENOTYPES, VACCINES } from "@/lib/people/form";

/** Answers that mean "no" or "none" on the parent form. A blank is different: not recorded. */
export function meansNone(value: string): boolean {
  const v = value.trim().toLowerCase().replace(/[.!]+$/, "");
  return /^(none|nil|nill|no|n\/?a|na|not applicable|none of the above|nothing|no allergies)$/.test(v) || /^no[ ,]+but\b/.test(v);
}

export function meansYes(value: string): boolean {
  return /^(yes|y)\b/i.test(value.trim());
}

export function readSex(value: string): "F" | "M" | null | "unclear" {
  const v = value.trim().toLowerCase();
  if (!v) return null;
  if (/^(f|female|girl)$/.test(v)) return "F";
  if (/^(m|male|boy)$/.test(v)) return "M";
  return "unclear";
}

export type BloodGroup = (typeof BLOOD_GROUPS)[number] | "unknown";

export function readBloodGroup(value: string): BloodGroup | null | "unclear" {
  const v = value.trim().toUpperCase().replace(/\s+/g, " ");
  if (!v) return null;
  if (/^(NOT KNOWN|UNKNOWN|DON'?T KNOW|NOT SURE)$/.test(v)) return "unknown";
  const m = v.match(/^(AB|A|B|O)\s*(\+|-|POS(ITIVE)?|NEG(ATIVE)?|\+VE|-VE)$/);
  if (!m) return "unclear";
  const sign = m[2].startsWith("+") || m[2].startsWith("POS") ? "+" : "-";
  return `${m[1]}${sign}` as BloodGroup;
}

export function readGenotype(value: string): (typeof GENOTYPES)[number] | null | "unclear" {
  const v = value.trim().toUpperCase();
  if (!v) return null;
  return (GENOTYPES as readonly string[]).includes(v) ? (v as (typeof GENOTYPES)[number]) : "unclear";
}

export function readMenstruation(value: string): "yes" | "no" | "not_applicable" | null | "unclear" {
  const v = value.trim().toLowerCase();
  if (!v) return null;
  if (/^not applicable|^n\/?a$/.test(v)) return "not_applicable";
  if (meansYes(v)) return "yes";
  if (/^no\b/.test(v)) return "no";
  return "unclear";
}

/** Google Forms puts ticked boxes in one cell, separated by commas. */
function ticked(value: string): string[] {
  return value
    .split(/,(?![^(]*\))/)
    .map((v) => v.trim())
    .filter(Boolean);
}

/** null: not recorded. []: none. Names not on our list are kept as written. */
export function readVaccines(value: string): string[] | null {
  if (!value.trim()) return null;
  const items = ticked(value);
  if (items.some((i) => /^all of the above$/i.test(i))) return [...VACCINES];
  if (items.every((i) => /^none of the above$/i.test(i) || meansNone(i))) return [];
  return items
    .filter((i) => !/^(none|all) of the above$/i.test(i))
    .map((i) => VACCINES.find((v) => v.toLowerCase() === i.toLowerCase().replace(/\s*\(or separate\)$/, "")) ?? i.replace(/^other:\s*/i, "").slice(0, 60));
}

/** Ticked conditions plus the details box, as one text. "None of the above" is None. */
export function readConditions(ticks: string, details: string): string | null {
  const items = ticked(ticks).filter((i) => !/^none of the above$/i.test(i) && !/^other:?$/i.test(i));
  const said = ticks.trim() !== "";
  const extra = details.trim() && !meansNone(details) ? details.trim() : "";
  if (items.length === 0 && !extra) return said || details.trim() ? "None" : null;
  return [items.join(", "), extra && (items.length ? `Details: ${extra}` : extra)].filter(Boolean).join(". ");
}

/** A yes/no question with no details box: "None", or "Yes" with a note to ask for details. */
export function readYesNo(value: string, yesText: string): { text: string | null; unclear: boolean } {
  if (!value.trim()) return { text: null, unclear: false };
  if (meansNone(value)) return { text: "None", unclear: false };
  if (meansYes(value)) return { text: yesText, unclear: false };
  return { text: value.trim().slice(0, 1000), unclear: true };
}

/** Unticked boxes on an answered question count as refused (agreed 22/12/2026). */
export function readConsents(value: string): Record<(typeof CONSENT_MEDICINES)[number], ConsentAnswer> {
  const answers = Object.fromEntries(CONSENT_MEDICINES.map((m) => [m, "not_recorded"])) as Record<
    (typeof CONSENT_MEDICINES)[number],
    ConsentAnswer
  >;
  if (!value.trim()) return answers;
  const text = value.toLowerCase();
  answers["Cough sweets and throat lozenges"] = /cough|lozenge/.test(text) ? "allowed" : "refused";
  answers["Paracetamol tablets"] = /tablet/.test(text) ? "allowed" : "refused";
  answers["Paracetamol syrup"] = /syrup/.test(text) ? "allowed" : "refused";
  return answers;
}

export type InhalerAnswer = { answer: ConsentAnswer; note: string | null; unclear: boolean };

export function readInhaler(value: string): InhalerAnswer {
  const v = value.trim().toLowerCase();
  if (!v) return { answer: "not_recorded", note: null, unclear: false };
  if (v.startsWith("i do not consent")) return { answer: "refused", note: null, unclear: false };
  if (v.startsWith("i consent")) return { answer: "allowed", note: null, unclear: false };
  if (/not been diagnosed/.test(v)) return { answer: "not_recorded", note: null, unclear: false };
  if (/diagnosed with asthma but no prescription/.test(v)) {
    return { answer: "not_recorded", note: "Asthma, no prescription recommended", unclear: false };
  }
  return { answer: "not_recorded", note: value.trim().slice(0, 200), unclear: true };
}
