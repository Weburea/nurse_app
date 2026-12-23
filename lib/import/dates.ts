export type DateOrder = "mdy" | "dmy";

export type DateResult =
  | { status: "blank" }
  | { status: "ok"; iso: string }
  | { status: "impossible"; text: string }
  | { status: "unreadable"; text: string };

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Reads a date such as 02/14/2025 (month first, the Google Form) or 14/02/2025
 * (day first, the notebook). Impossible dates are flagged, never guessed.
 */
export function parseDate(text: string, order: DateOrder, today: Date = new Date()): DateResult {
  const value = text.trim();
  if (!value) return { status: "blank" };

  const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const parts = iso
    ? { y: iso[1], m: iso[2], d: iso[3] }
    : (() => {
        const m = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:\s.*)?$/);
        if (!m) return null;
        return order === "mdy" ? { m: m[1], d: m[2], y: m[3] } : { d: m[1], m: m[2], y: m[3] };
      })();
  if (!parts) return { status: "unreadable", text: value };

  let year = Number(parts.y);
  if (parts.y.length === 2) {
    const thisYear = today.getUTCFullYear() % 100;
    year += year <= thisYear ? 2000 : 1900;
  }
  const month = Number(parts.m);
  const day = Number(parts.d);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return { status: "impossible", text: value };

  const result = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (result < "1900-01-01" || result > today.toISOString().slice(0, 10)) return { status: "impossible", text: value };
  return { status: "ok", iso: result };
}

/** "2025-02-14" as "14 February 2025", so a swapped day and month is easy to spot. */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/**
 * The Google Form timestamp, for example "8/14/2026 14:59:03", read as Lagos time.
 * Returns an ISO time, or null if it cannot be read.
 */
export function parseTimestamp(text: string, order: DateOrder): string | null {
  const value = text.trim();
  const date = parseDate(value.split(/\s+/)[0] ?? "", order);
  if (date.status !== "ok") return null;
  const time = value.match(/\s(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  const [h, min, s] = time ? [time[1], time[2], time[3] ?? "00"] : ["00", "00", "00"];
  return `${date.iso}T${h.padStart(2, "0")}:${min}:${s}+01:00`;
}

/** Guesses the order from the dates in a column: a first number above 12 means day first. */
export function guessOrder(samples: string[]): DateOrder | null {
  let mdy = false;
  let dmy = false;
  for (const s of samples) {
    const m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/);
    if (!m) continue;
    if (Number(m[1]) > 12) dmy = true;
    if (Number(m[2]) > 12) mdy = true;
  }
  if (mdy && !dmy) return "mdy";
  if (dmy && !mdy) return "dmy";
  return null;
}
