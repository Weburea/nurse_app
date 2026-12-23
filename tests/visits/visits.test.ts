// @vitest-environment node
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import { hasTestDb, NURSE, TOBI } from "../db/test-db";
import type { CurrentUser } from "@/lib/auth/access";
import { NotAllowedError } from "@/lib/db/people";
import { addChoice, getQuickChoices, renameChoice, reorderChoices, setChoiceActive } from "@/lib/db/quick-choices";
import * as schema from "@/lib/db/schema";
import { strictSslUrl } from "@/lib/db/url";
import { createVisit, getVisitPerson, searchPeopleForVisit } from "@/lib/db/visits";
import { visitInput, type VisitFormValues } from "@/lib/visits/form";

vi.mock("@/lib/db/client", () => ({ db: {} }));

const nurse: CurrentUser = { id: NURSE, name: "Test Nurse", email: "test.nurse@example.com", role: "nurse" };
const head: CurrentUser = { id: "00000000-0000-0000-0000-000000000002", name: "Test Head", email: "test.head@example.com", role: "head" };

// Tuesday 22 December 2026, 10:00 AM in Lagos.
const now = new Date("2026-12-22T09:00:00Z");
const base = (overrides: Partial<VisitFormValues> = {}) =>
  visitInput.parse({
    personId: TOBI,
    occurredAt: "2026-12-22T09:30:00+01:00",
    complaints: ["Headache"],
    otherComplaint: "",
    place: "Classroom",
    cause: "",
    firstAid: ["Rested in the clinic", "Vital signs checked"],
    followUp: [],
    temperature: "37.8",
    description: "",
    parentInformed: false,
    checkBack: "not_needed",
    timeConfirmed: false,
    ...overrides,
  });

describe.skipIf(!hasTestDb)("New visit on the test branch", () => {
  const pool = new pg.Pool({ connectionString: strictSslUrl(process.env.DATABASE_URL_TEST ?? "postgres://x") });
  const db = drizzle({ client: pool, schema });
  const made: string[] = [];
  // A unique complaint per run, so this test's visits are easy to find and remove.
  const marker = `Test complaint ${Date.now()}`;

  afterAll(async () => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true)", [NURSE]);
      await client.query("delete from visits where id = any($1)", [made]);
      await client.query("delete from quick_choices where label like 'Test choice %'");
      await client.query("commit");
    } finally {
      client.release();
      await pool.end();
    }
  });

  test("choosing someone shows their allergies straight away", async () => {
    const found = await searchPeopleForVisit(nurse, "tob", db);
    expect(found.map((p) => p.fullName)).toContain("Tobi Sample");
    const tobi = await getVisitPerson(nurse, TOBI, db);
    expect(tobi?.allergies.map((a) => a.substance)).toEqual(["Milk"]);
  });

  test("saves the visit as one log line, with the nurse in the history", async () => {
    const result = await createVisit(nurse, base({ complaints: ["Headache"], otherComplaint: marker }), db, now);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    made.push(result.id);

    const { rows } = await pool.query("select complaint, first_aid, temperature_c::text, check_back_choice, entered_by from visits where id = $1", [result.id]);
    expect(rows[0]).toEqual({
      complaint: `Headache, ${marker}`,
      first_aid: "Rested in the clinic, Vital signs checked",
      temperature_c: "37.8",
      check_back_choice: "not_needed",
      entered_by: NURSE,
    });
    const history = await pool.query("select changed_by from audit_log where table_name = 'visits' and row_id = $1", [result.id]);
    expect(history.rows).toEqual([{ changed_by: NURSE }]);
  });

  test("pressing Save twice, even at the same moment, makes one visit", async () => {
    const input = base({ complaints: [], otherComplaint: `${marker} twice` });
    const [a, b] = await Promise.all([createVisit(nurse, input, db, now), createVisit(nurse, input, db, now)]);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    made.push(a.id);
    expect(a.id).toBe(b.id);
    expect([a.alreadySaved, b.alreadySaved].sort()).toEqual([false, true]);
    const { rows } = await pool.query("select count(*)::int as n from visits where complaint = $1", [`${marker} twice`]);
    expect(rows[0].n).toBe(1);
  });

  test("a time in the future or outside school hours needs a yes first", async () => {
    const future = await createVisit(nurse, base({ occurredAt: "2026-12-22T11:00:00+01:00", otherComplaint: `${marker} later` }), db, now);
    expect(future).toEqual({ ok: false, reason: "confirm-time", future: true, outsideHours: false });

    const early = await createVisit(nurse, base({ occurredAt: "2026-12-22T07:30:00+01:00", otherComplaint: `${marker} early` }), db, now);
    expect(early).toEqual({ ok: false, reason: "confirm-time", future: false, outsideHours: true });

    const confirmed = await createVisit(
      nurse,
      base({ occurredAt: "2026-12-22T07:30:00+01:00", otherComplaint: `${marker} early`, timeConfirmed: true }),
      db,
      now,
    );
    expect(confirmed.ok).toBe(true);
    if (confirmed.ok) made.push(confirmed.id);
  });

  test("someone marked as left cannot get a new visit", async () => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true)", [NURSE]);
      await client.query("update people set active = false where id = $1", [TOBI]);
      await client.query("commit");
      expect(await createVisit(nurse, base({ otherComplaint: `${marker} left` }), db, now)).toEqual({ ok: false, reason: "person-not-found" });
      expect(await getVisitPerson(nurse, TOBI, db)).toBeNull();
    } finally {
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true)", [NURSE]);
      await client.query("update people set active = true where id = $1", [TOBI]);
      await client.query("commit");
      client.release();
    }
  });

  test("the head cannot search, open or log visits", async () => {
    await expect(searchPeopleForVisit(head, "tob", db)).rejects.toBeInstanceOf(NotAllowedError);
    await expect(getVisitPerson(head, TOBI, db)).rejects.toBeInstanceOf(NotAllowedError);
    await expect(createVisit(head, base(), db, now)).rejects.toBeInstanceOf(NotAllowedError);
    await expect(getQuickChoices(head, false, db)).rejects.toBeInstanceOf(NotAllowedError);
  });

  test("quick choices start with the paper log lists and can be edited", async () => {
    const start = await getQuickChoices(nurse, false, db);
    expect(start.complaint.map((c) => c.label)).toContain("Headache");
    expect(start.place.map((c) => c.label)).toContain("Car park (pick-up or drop-off)");
    expect(start.follow_up.map((c) => c.label)).toContain("Returned to duty post");

    const name = `Test choice ${Date.now()}`;
    expect(await addChoice(nurse, "complaint", name, db)).toEqual({ ok: true });
    expect((await addChoice(nurse, "complaint", name.toUpperCase(), db)).ok).toBe(false);

    let list = (await getQuickChoices(nurse, true, db)).complaint;
    const added = list.find((c) => c.label === name)!;
    expect(list.at(-1)?.id).toBe(added.id);

    // Drag the new item to the top.
    const dragged = [added.id, ...list.filter((c) => c.id !== added.id).map((c) => c.id)];
    expect(await reorderChoices(nurse, "complaint", dragged, db)).toEqual({ ok: true });
    list = (await getQuickChoices(nurse, true, db)).complaint;
    expect(list.map((c) => c.id)).toEqual(dragged);
    // An order that leaves an item out, or mixes lists, is refused.
    expect((await reorderChoices(nurse, "complaint", dragged.slice(1), db)).ok).toBe(false);
    const placeId = (await getQuickChoices(nurse, true, db)).place[0].id;
    expect((await reorderChoices(nurse, "complaint", [...dragged.slice(1), placeId], db)).ok).toBe(false);
    await expect(reorderChoices(head, "complaint", dragged, db)).rejects.toBeInstanceOf(NotAllowedError);
    // Put the starter order back for other tests.
    await reorderChoices(nurse, "complaint", [...dragged.slice(1), added.id], db);

    await renameChoice(nurse, added.id, `${name} renamed`, db);
    await setChoiceActive(nurse, added.id, false, db);
    expect((await getQuickChoices(nurse, false, db)).complaint.some((c) => c.id === added.id)).toBe(false);
    expect((await getQuickChoices(nurse, true, db)).complaint.find((c) => c.id === added.id)).toMatchObject({
      label: `${name} renamed`,
      active: false,
    });
  });
});
