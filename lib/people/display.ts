import { TIME_ZONE } from "@/lib/time";

/**
 * Rule 6: blank does not mean "none". Anything not recorded says so in words.
 * "None" only appears when someone recorded it.
 */
export const NOT_RECORDED = "Not recorded";

export type AllergyStatus = "not_recorded" | "none" | "listed";

export type AllergySummary =
  | { tone: "waiting"; text: string; items: [] }
  | { tone: "good"; text: string; items: [] }
  | { tone: "alert"; text: string; items: string[] };

export function allergySummary(status: string, items: { substance: string; reaction: string | null }[]): AllergySummary {
  if (status === "none") return { tone: "good", text: "None", items: [] };
  if (status === "listed" && items.length > 0) {
    const words = items.map((a) => (a.reaction ? `${a.substance} (${a.reaction})` : a.substance));
    return { tone: "alert", text: words.join(", "), items: words };
  }
  // "listed" with nothing listed is treated as not recorded, never as none.
  return { tone: "waiting", text: NOT_RECORDED, items: [] };
}

/** A free-text detail: shown as written, or "Not recorded" when blank. */
export function recorded(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : NOT_RECORDED;
}

/** Vaccines: no list means not recorded; an empty list means the parent said none. */
export function vaccinesText(vaccines: string[] | null): string {
  if (vaccines === null) return NOT_RECORDED;
  return vaccines.length === 0 ? "None" : vaccines.join(", ");
}

/** Date only (no time zone shift), for example "05/03/2018". */
export function formatDateOnly(isoDate: string | null): string {
  if (!isoDate) return NOT_RECORDED;
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

/** Whole years, counted in Lagos time. */
export function ageInYears(isoDate: string | null, now: Date = new Date()): number | null {
  if (!isoDate) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
  const [ty, tm, td] = today.split("-").map(Number);
  const [y, m, d] = isoDate.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

/** The school year runs September to August, for example "2026/2027". */
export function schoolYear(now: Date = new Date()): string {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now).split("-").map(Number);
  return m >= 9 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

/** The non-prescription medicines on the parent form, plus the emergency inhaler. */
export const CONSENT_MEDICINES = [
  "Cough sweets and throat lozenges",
  "Paracetamol tablets",
  "Paracetamol syrup",
  "Emergency asthma inhaler",
] as const;

export type ConsentAnswer = "allowed" | "refused" | "not_recorded";

export const CONSENT_WORDS: Record<ConsentAnswer, string> = {
  allowed: "Allowed",
  refused: "Refused",
  not_recorded: NOT_RECORDED,
};
