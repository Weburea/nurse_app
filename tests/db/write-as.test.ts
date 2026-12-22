// @vitest-environment node
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { afterAll, describe, expect, test, vi } from "vitest";
import * as schema from "@/lib/db/schema";
import { strictSslUrl } from "@/lib/db/url";
import { writeAs } from "@/lib/db/write";
import { NURSE, TOBI, hasTestDb } from "./test-db";

// The app's own client uses the real database. These tests pass the test branch in instead.
vi.mock("@/lib/db/client", () => ({ db: {} }));

class RollBack extends Error {
  constructor(readonly result: unknown) {
    super("roll back");
  }
}

describe.skipIf(!hasTestDb)("writeAs (test branch)", () => {
  const pool = new pg.Pool({ connectionString: strictSslUrl(process.env.DATABASE_URL_TEST ?? "postgres://x") });
  const testDb = drizzle({ client: pool, schema });
  afterAll(() => pool.end());

  test("labels the change with the user, and the history records them", async () => {
    // Throwing at the end rolls the transaction back, so the test leaves nothing behind.
    const error = await writeAs(
      NURSE,
      async (tx) => {
        const [visit] = await tx
          .insert(schema.visits)
          .values({ personId: TOBI, complaint: "Written by writeAs", enteredBy: NURSE })
          .returning({ id: schema.visits.id });
        const history = await tx.execute(
          sql`select changed_by from audit_log where table_name = 'visits' and row_id = ${visit.id}`,
        );
        throw new RollBack(history.rows);
      },
      testDb,
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RollBack);
    expect((error as RollBack).result).toEqual([{ changed_by: NURSE }]);
  });

  test("saves nothing if any part fails", async () => {
    const marker = `Half-finished ${Date.now()}`;
    await writeAs(
      NURSE,
      async (tx) => {
        await tx.insert(schema.visits).values({ personId: TOBI, complaint: marker, enteredBy: NURSE });
        throw new Error("something failed halfway");
      },
      testDb,
    ).catch(() => undefined);

    const { rowCount } = await pool.query("select 1 from visits where complaint = $1", [marker]);
    expect(rowCount).toBe(0);
  });

  test("a change without writeAs is refused by the database", async () => {
    await expect(
      testDb.insert(schema.visits).values({ personId: TOBI, complaint: "No user", enteredBy: NURSE }),
    ).rejects.toThrow();
  });

  test("rejects anything that is not a user id", async () => {
    await expect(writeAs("not-a-user", async () => undefined, testDb)).rejects.toThrow(/app_users id/);
  });
});
