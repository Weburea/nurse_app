// @vitest-environment node
import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import { hasTestDb, NURSE } from "../db/test-db";
import type { CurrentUser } from "@/lib/auth/access";
import { importPeople, listImports, undoImport } from "@/lib/db/imports";
import { NotAllowedError } from "@/lib/db/people";
import * as schema from "@/lib/db/schema";
import { strictSslUrl } from "@/lib/db/url";
import { guessColumns } from "@/lib/import/columns";
import { toTable } from "@/lib/import/csv";
import { buildRow } from "@/lib/import/rows";
import { importRequestSchema } from "@/lib/import/schema";
import { schoolYear } from "@/lib/people/display";

vi.mock("@/lib/db/client", () => ({ db: {} }));

const nurse: CurrentUser = { id: NURSE, name: "Test Nurse", email: "test.nurse@example.com", role: "nurse" };
const head: CurrentUser = { id: "00000000-0000-0000-0000-000000000002", name: "Test Head", email: "test.head@example.com", role: "head" };

/** The example file, checked the way the import screen does it, keeping only rows with no errors. */
function exampleRequest(suffix: string) {
  const table = toTable(readFileSync("tests/fixtures/parent-form-example.csv", "utf8"));
  const map = guessColumns(table.headers, table.rows);
  const people = table.rows
    .map((cells, i) => buildRow(cells, i + 2, map, "mdy"))
    .filter((b) => !b.issues.some((i) => i.level === "error"))
    // Unique names per test run, so look-alike checks elsewhere are not disturbed.
    .map((b) => ({ ...b.person, fullName: `${b.person.fullName} ${suffix}` }));
  return importRequestSchema.parse({ people, schoolYear: schoolYear() });
}

describe("the server checks what the browser sends", () => {
  test("a made-up blood group or an impossible date is refused", () => {
    const good = exampleRequest("x").people[0];
    expect(importRequestSchema.safeParse({ people: [{ ...good, bloodGroup: "Z+" }], schoolYear: "2026/2027" }).success).toBe(false);
    expect(importRequestSchema.safeParse({ people: [{ ...good, dateOfBirth: "2999-01-01" }], schoolYear: "2026/2027" }).success).toBe(false);
    expect(importRequestSchema.safeParse({ people: [], schoolYear: "2026/2027" }).success).toBe(false);
  });
});

describe.skipIf(!hasTestDb)("importing on the test branch", () => {
  const pool = new pg.Pool({ connectionString: strictSslUrl(process.env.DATABASE_URL_TEST ?? "postgres://x") });
  const db = drizzle({ client: pool, schema });
  afterAll(() => pool.end());

  const person = async (name: string) =>
    (await pool.query("select * from people where full_name = $1", [name])).rows[0];

  test("only the nurse can import", async () => {
    await expect(importPeople(head, exampleRequest("head"), db)).rejects.toBeInstanceOf(NotAllowedError);
  });

  test("imports the example, keeps None apart from blank, and undoes as a whole", async () => {
    const run = `R${Date.now()}`;
    const request = exampleRequest(run);
    const batchId = await importPeople(nurse, request, db);

    const { rows: added } = await pool.query("select count(*)::int as n from people where import_batch_id = $1", [batchId]);
    expect(added[0].n).toBe(request.people.length);

    // A complete form: "None" is saved as None.
    const amaka = await person(`Amaka Testperson ${run}`);
    expect(amaka).toMatchObject({ allergy_status: "none", conditions: "None", prescriptions: "None", agreements_accepted: true, menstruation: "no" });
    // A blank form: everything stays not recorded.
    const bisi = await person(`Bisi Invented ${run}`);
    expect(bisi).toMatchObject({ allergy_status: "not_recorded", conditions: null, prescriptions: null, blood_group: null, vaccines: null });
    // The parent's "Not Known" blood group is kept as an answer.
    expect((await person(`Toby Sample ${run}`)).blood_group).toBe("unknown");

    const chinedu = await person(`Chinedu Example ${run}`);
    expect(chinedu.allergy_notes).toContain("antihistamine");
    const { rows: chineduContacts } = await pool.query(
      "select relation, email, phone, is_primary from contacts where person_id = $1 order by is_primary desc",
      [chinedu.id],
    );
    expect(chineduContacts).toEqual([
      { relation: "Parent or guardian", email: "chinedu.parent@example.com", phone: null, is_primary: true },
      { relation: "Doctor", email: null, phone: "+234 800 000 1111", is_primary: false },
    ]);
    const { rows: consents } = await pool.query(
      "select medicine, allowed from medicine_consents where person_id = $1 and school_year = $2 order by medicine",
      [chinedu.id, schoolYear()],
    );
    expect(consents).toEqual([
      { medicine: "Cough sweets and throat lozenges", allowed: false },
      { medicine: "Emergency asthma inhaler", allowed: true },
      { medicine: "Paracetamol syrup", allowed: true },
      { medicine: "Paracetamol tablets", allowed: false },
    ]);
    // A blank consent answer saves nothing, so the medicine check will say Not recorded.
    expect((await pool.query("select 1 from medicine_consents where person_id = $1", [bisi.id])).rowCount).toBe(0);

    expect((await listImports(nurse, db)).find((i) => i.id === batchId)).toMatchObject({ peopleCount: request.people.length, undoneAt: null });

    // Undo the whole import.
    expect(await undoImport(nurse, batchId, db)).toEqual({ ok: true, removed: request.people.length });
    expect((await pool.query("select 1 from people where import_batch_id = $1", [batchId])).rowCount).toBe(0);
    expect(await undoImport(nurse, batchId, db)).toEqual({ ok: false, reason: "already-undone" });

    // Nothing disappears: the removed people are still in the history.
    const { rows: history } = await pool.query(
      "select count(*)::int as n from audit_log where table_name = 'people' and action = 'DELETE' and old_row->>'import_batch_id' = $1",
      [batchId],
    );
    expect(history[0].n).toBe(request.people.length);
  });

  test("an import cannot be undone once a visit is logged for someone in it", async () => {
    const run = `V${Date.now()}`;
    const batchId = await importPeople(nurse, exampleRequest(run), db);
    const amaka = await person(`Amaka Testperson ${run}`);

    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true)", [NURSE]);
      await client.query("insert into visits (person_id, complaint, entered_by) values ($1, 'Headache', $2)", [amaka.id, NURSE]);
      await client.query("commit");

      expect(await undoImport(nurse, batchId, db)).toEqual({ ok: false, reason: "has-visits" });
      expect((await pool.query("select 1 from people where import_batch_id = $1", [batchId])).rowCount).toBeGreaterThan(0);
    } finally {
      // Tidy the test branch: remove the visit, then undo.
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true)", [NURSE]);
      await client.query("delete from visits where person_id = $1", [amaka.id]);
      await client.query("commit");
      client.release();
    }
    expect((await undoImport(nurse, batchId, db)).ok).toBe(true);
  });
});
