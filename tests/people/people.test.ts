// @vitest-environment node
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import { hasTestDb, NURSE, TOBI } from "../db/test-db";
import type { CurrentUser } from "@/lib/auth/access";
import { findLookAlikes, getPersonProfile, listPeople, NotAllowedError, savePerson, setPersonActive } from "@/lib/db/people";
import * as schema from "@/lib/db/schema";
import { strictSslUrl } from "@/lib/db/url";
import { ageInYears, allergySummary, NOT_RECORDED, recorded, schoolYear, vaccinesText } from "@/lib/people/display";
import { personInput, type PersonFormValues } from "@/lib/people/form";
import { emptyPersonValues } from "@/lib/people/form-values";
import { namesLookAlike } from "@/lib/people/similar";

vi.mock("@/lib/db/client", () => ({ db: {} }));

/**
 * A made-up word, different every run. Letters only, because similar-name
 * checks ignore numbers, so "Pupil 1" and "Pupil 2" would look alike.
 */
function uniqueWord(): string {
  return Date.now().toString(36).replace(/\d/g, (d) => "qwrtypsdfg"[Number(d)]) + "x";
}

const ADA = "10000000-0000-0000-0000-000000000002";
const TEACHER = "10000000-0000-0000-0000-000000000003";
const nurse: CurrentUser = { id: NURSE, name: "Test Nurse", email: "test.nurse@example.com", role: "nurse" };
const head: CurrentUser = { id: "00000000-0000-0000-0000-000000000002", name: "Test Head", email: "test.head@example.com", role: "head" };

describe("none, not recorded and listed stay different", () => {
  test("allergies", () => {
    expect(allergySummary("not_recorded", [])).toMatchObject({ tone: "waiting", text: "Not recorded" });
    expect(allergySummary("none", [])).toMatchObject({ tone: "good", text: "None" });
    expect(allergySummary("listed", [{ substance: "Milk", reaction: "Rash" }])).toMatchObject({
      tone: "alert",
      text: "Milk (Rash)",
    });
    // "Listed" with nothing listed must never read as "None".
    expect(allergySummary("listed", [])).toMatchObject({ text: NOT_RECORDED });
  });

  test("free-text details: blank is not recorded, a written None stays None", () => {
    expect(recorded(null)).toBe(NOT_RECORDED);
    expect(recorded("   ")).toBe(NOT_RECORDED);
    expect(recorded("None")).toBe("None");
    expect(vaccinesText(null)).toBe(NOT_RECORDED);
    expect(vaccinesText([])).toBe("None");
    expect(vaccinesText(["Polio", "BCG"])).toBe("Polio, BCG");
  });
});

describe("dates", () => {
  test("the school year turns over in September, Lagos time", () => {
    expect(schoolYear(new Date("2026-12-22T12:00:00Z"))).toBe("2026/2027");
    expect(schoolYear(new Date("2027-08-31T12:00:00Z"))).toBe("2026/2027");
    // 23:30 UTC on 31 August is already 1 September in Lagos.
    expect(schoolYear(new Date("2027-08-31T23:30:00Z"))).toBe("2027/2028");
  });

  test("age in whole years", () => {
    expect(ageInYears("2018-03-05", new Date("2026-12-22T12:00:00Z"))).toBe(8);
    expect(ageInYears("2018-12-23", new Date("2026-12-22T12:00:00Z"))).toBe(7);
    expect(ageInYears(null)).toBeNull();
  });
});

describe("similar names", () => {
  test.each([
    ["Tobi Sample", "Toby Sample", true],
    ["Tobi Sample", "Sample Tobi", true],
    ["Mr Test Teacher", "Test Teacher", true],
    ["Adaeze Okafor", "Adeze Okafor", true],
    ["Tobi Sample", "Ada Example", false],
    ["Tobi Sample", "Tobi Adeyemi", false],
    ["Ada", "Ada Example", false],
  ])("%s and %s: %s", (a, b, expected) => {
    expect(namesLookAlike(a, b)).toBe(expected);
  });
});

describe("form checks on the server", () => {
  const base = (): PersonFormValues => ({ ...emptyPersonValues(), fullName: "New Person" });

  test("blank answers are saved as not recorded, not as empty text", () => {
    const parsed = personInput.parse(base());
    expect(parsed).toMatchObject({ sex: null, dateOfBirth: null, bloodGroup: null, conditions: null, vaccines: null });
  });

  test("'has allergies' needs at least one, and 'none' cannot carry any", () => {
    expect(personInput.safeParse({ ...base(), allergyStatus: "listed", allergies: [] }).success).toBe(false);
    expect(
      personInput.safeParse({ ...base(), allergyStatus: "none", allergies: [{ substance: "Milk", reaction: "" }] }).success,
    ).toBe(false);
  });

  test("a contact needs a phone or an email", () => {
    const contact = { fullName: "Parent", relation: "", phone: "", email: "", isPrimary: true };
    expect(personInput.safeParse({ ...base(), contacts: [contact] }).success).toBe(false);
    expect(personInput.safeParse({ ...base(), contacts: [{ ...contact, phone: "+234 800 000 0000" }] }).success).toBe(true);
  });

  test("a date of birth in the future is refused", () => {
    expect(personInput.safeParse({ ...base(), dateOfBirth: "2999-01-01" }).success).toBe(false);
  });
});

describe.skipIf(!hasTestDb)("People on the test branch", () => {
  const pool = new pg.Pool({ connectionString: strictSslUrl(process.env.DATABASE_URL_TEST ?? "postgres://x") });
  const db = drizzle({ client: pool, schema });
  const made: string[] = [];

  afterAll(async () => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true)", [NURSE]);
      await client.query("delete from people where id = any($1)", [made]);
      await client.query("commit");
    } finally {
      client.release();
      await pool.end();
    }
  });

  test("Ada Example shows allergies as Not recorded, Mr Test Teacher as None, Tobi lists Milk", async () => {
    const ada = await getPersonProfile(nurse, ADA, db);
    const teacher = await getPersonProfile(nurse, TEACHER, db);
    const tobi = await getPersonProfile(nurse, TOBI, db);
    expect(allergySummary(ada!.allergyStatus, ada!.allergies).text).toBe("Not recorded");
    expect(allergySummary(teacher!.allergyStatus, teacher!.allergies).text).toBe("None");
    expect(allergySummary(tobi!.allergyStatus, tobi!.allergies).text).toBe("Milk");
  });

  test("Tobi's consent: syrup allowed, tablets refused, lozenges not recorded", async () => {
    const tobi = await getPersonProfile(nurse, TOBI, db);
    const answer = (m: string) => tobi!.consents.find((c) => c.medicine === m)?.answer;
    expect(answer("Paracetamol syrup")).toBe("allowed");
    expect(answer("Paracetamol tablets")).toBe("refused");
    expect(answer("Cough sweets and throat lozenges")).toBe("not_recorded");
  });

  test("search and filters", async () => {
    expect((await listPeople(nurse, { q: "tobi" }, db)).map((p) => p.fullName)).toContain("Tobi Sample");
    const staff = await listPeople(nurse, { kind: "staff" }, db);
    expect(staff.length).toBeGreaterThan(0);
    expect(staff.every((p) => p.kind === "staff")).toBe(true);
    // Other test files may add people at the same time, so check membership rather than an exact list.
    const toddlers = await listPeople(nurse, { className: "Toddler Class" }, db);
    expect(toddlers.map((p) => p.fullName)).toContain("Ngozi Demo");
    expect(toddlers.every((p) => p.className === "Toddler Class")).toBe(true);
  });

  test("the head cannot list, open, search or save people", async () => {
    await expect(listPeople(head, {}, db)).rejects.toBeInstanceOf(NotAllowedError);
    await expect(getPersonProfile(head, TOBI, db)).rejects.toBeInstanceOf(NotAllowedError);
    await expect(findLookAlikes(head, "Tobi", null, db)).rejects.toBeInstanceOf(NotAllowedError);
    const input = personInput.parse({ ...emptyPersonValues(), fullName: "Head Attempt" });
    await expect(savePerson(head, input, null, db)).rejects.toBeInstanceOf(NotAllowedError);
  });

  test("adding a similar name asks first, then saves once confirmed, with history", async () => {
    const values = { ...emptyPersonValues(), fullName: "Toby Sample" };
    const first = await savePerson(nurse, personInput.parse(values), null, db);
    expect(first.ok).toBe(false);
    if (first.ok || !("lookAlikes" in first)) throw new Error("expected a warning");
    expect(first.lookAlikes.map((p) => p.fullName)).toContain("Tobi Sample");

    const confirmed = await savePerson(
      nurse,
      personInput.parse({ ...values, confirmedDifferent: first.lookAlikes.map((p) => p.id) }),
      null,
      db,
    );
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    made.push(confirmed.id);

    const { rows } = await pool.query(
      "select changed_by from audit_log where table_name = 'people' and row_id = $1 and action = 'INSERT'",
      [confirmed.id],
    );
    expect(rows).toEqual([{ changed_by: NURSE }]);
  });

  test("allergies, contacts and consent are saved, changed and cleared correctly", async () => {
    const values: PersonFormValues = {
      ...emptyPersonValues(),
      fullName: `Zainab ${uniqueWord()}`,
      allergyStatus: "listed",
      allergies: [{ substance: "Peanuts", reaction: "Swelling" }],
      contacts: [{ fullName: "Parent Unique", relation: "Mother", phone: "+234 800 111 2222", email: "", isPrimary: true }],
      consents: { ...emptyPersonValues().consents, "Paracetamol syrup": "allowed" },
    };
    const saved = await savePerson(nurse, personInput.parse(values), null, db);
    if (!saved.ok) throw new Error("expected save");
    made.push(saved.id);

    let profile = await getPersonProfile(nurse, saved.id, db);
    expect(allergySummary(profile!.allergyStatus, profile!.allergies).text).toBe("Peanuts (Swelling)");
    expect(profile!.contacts[0]).toMatchObject({ fullName: "Parent Unique", isPrimary: true, email: null });
    expect(profile!.consents.find((c) => c.medicine === "Paracetamol syrup")?.answer).toBe("allowed");

    // The parent now says: no allergies, and consent not given this year.
    const changed = { ...values, allergyStatus: "none" as const, allergies: [], consents: emptyPersonValues().consents };
    expect((await savePerson(nurse, personInput.parse(changed), saved.id, db)).ok).toBe(true);
    profile = await getPersonProfile(nurse, saved.id, db);
    expect(allergySummary(profile!.allergyStatus, profile!.allergies).text).toBe("None");
    expect(profile!.consents.find((c) => c.medicine === "Paracetamol syrup")?.answer).toBe("not_recorded");

    // The removed allergy is still in the history.
    const { rows } = await pool.query(
      "select old_row->>'substance' as substance from audit_log where table_name = 'allergies' and action = 'DELETE' and old_row->>'person_id' = $1",
      [saved.id],
    );
    expect(rows).toEqual([{ substance: "Peanuts" }]);
  });

  test("someone marked as left is hidden from lists but kept, and can come back", async () => {
    const word = uniqueWord();
    const saved = await savePerson(nurse, personInput.parse({ ...emptyPersonValues(), fullName: `Leaving ${word}` }), null, db);
    if (!saved.ok) throw new Error("expected save");
    made.push(saved.id);

    expect(await setPersonActive(nurse, saved.id, false, db)).toBe(true);
    expect((await listPeople(nurse, { q: word }, db)).length).toBe(0);
    expect((await listPeople(nurse, { q: word, showLeft: true }, db)).length).toBe(1);
    expect(await getPersonProfile(nurse, saved.id, db)).not.toBeNull();

    await setPersonActive(nurse, saved.id, true, db);
    expect((await listPeople(nurse, { q: word }, db)).length).toBe(1);
  });
});
