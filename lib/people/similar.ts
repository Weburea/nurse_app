/** Titles are ignored when comparing names: "Mr Test Teacher" matches "Test Teacher". */
const TITLES = new Set(["mr", "mrs", "ms", "miss", "dr", "master", "aunty", "uncle"]);

export function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z\s'-]/g, " ")
    .split(/[\s'-]+/)
    .filter((w) => w && !TITLES.has(w));
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/** Close spelling, allowing one slip per four letters: "Tobi" and "Toby", "Adaeze" and "Adeze". */
function closeWords(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4) return false;
  return editDistance(a, b) <= Math.floor(Math.max(a.length, b.length) / 4);
}

/**
 * True when two names could be the same person: the same words in any order,
 * or every word of the shorter name closely matching a word of the longer one.
 */
export function namesLookAlike(a: string, b: string): boolean {
  const wa = nameWords(a);
  const wb = nameWords(b);
  if (wa.length === 0 || wb.length === 0) return false;
  const [short, long] = wa.length <= wb.length ? [wa, wb] : [wb, wa];
  if (short.length === 1 && long.length > 1) return false;
  return short.every((w) => long.some((v) => closeWords(w, v)));
}
