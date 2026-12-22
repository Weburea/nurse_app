// @vitest-environment node
import { readFileSync } from "node:fs";
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { NURSE, TOBI, actAs, connect, hasTestDb, inRolledBackTransaction } from "./test-db";

describe.skipIf(!hasTestDb)("database (test branch)", () => {
  let client: pg.Client;

  beforeAll(async () => {
    client = await connect();
  });
  afterAll(async () => {
    await client?.end();
  });

  async function addVisit(occurredAtUtc: string): Promise<string> {
    const { rows } = await client.query(
      `insert into visits (person_id, occurred_at, complaint, entered_by)
       values ($1, $2, 'Test complaint', $3) returning id`,
      [TOBI, occurredAtUtc, NURSE],
    );
    return rows[0].id as string;
  }

  describe("daily log uses Lagos time", () => {
    test("08:30 UTC shows as 9:30 AM on the same day", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        const id = await addVisit("2027-01-11T08:30:00Z");
        const { rows } = await client.query(
          "select log_date::text as d, log_time from daily_log where visit_id = $1",
          [id],
        );
        expect(rows[0]).toEqual({ d: "2027-01-11", log_time: "9:30 AM" });
      }));

    test("23:30 UTC belongs to the next day in Lagos, at 12:30 AM", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        const id = await addVisit("2027-01-11T23:30:00Z");
        const { rows } = await client.query(
          "select log_date::text as d, log_time from daily_log where visit_id = $1",
          [id],
        );
        expect(rows[0]).toEqual({ d: "2027-01-12", log_time: "12:30 AM" });
      }));

    test("a removed visit leaves the daily log", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        const id = await addVisit("2027-01-11T08:30:00Z");
        await client.query("update visits set removed_at = now() where id = $1", [id]);
        const { rowCount } = await client.query("select 1 from daily_log where visit_id = $1", [id]);
        expect(rowCount).toBe(0);
      }));
  });

  describe("reminders", () => {
    async function addReminder(visitId: string): Promise<string> {
      const { rows } = await client.query(
        `insert into reminders (visit_id, title, due_at, created_by)
         values ($1, 'Check back', now() + interval '30 minutes', $2) returning id`,
        [visitId, NURSE],
      );
      return rows[0].id as string;
    }

    test("closing a visit cancels its waiting reminders", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        const visit = await addVisit("2027-01-11T08:30:00Z");
        const reminder = await addReminder(visit);
        await client.query("update visits set status = 'closed', closed_at = now() where id = $1", [visit]);
        const { rows } = await client.query("select status, finished_at from reminders where id = $1", [reminder]);
        expect(rows[0].status).toBe("cancelled");
        expect(rows[0].finished_at).not.toBeNull();
      }));

    test("removing a visit cancels its waiting reminders", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        const visit = await addVisit("2027-01-11T08:30:00Z");
        const reminder = await addReminder(visit);
        await client.query("update visits set removed_at = now() where id = $1", [visit]);
        const { rows } = await client.query("select status from reminders where id = $1", [reminder]);
        expect(rows[0].status).toBe("cancelled");
      }));

    test("a repeat alert is not written to the history, but a move is", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        const visit = await addVisit("2027-01-11T08:30:00Z");
        const reminder = await addReminder(visit);
        await client.query("update reminders set times_sent = times_sent + 1 where id = $1", [reminder]);
        await client.query(
          "update reminders set due_at = due_at + interval '10 minutes', version = version + 1 where id = $1",
          [reminder],
        );
        const { rows } = await client.query(
          "select action from audit_log where table_name = 'reminders' and row_id = $1 order by id",
          [reminder],
        );
        expect(rows.map((r) => r.action)).toEqual(["INSERT", "UPDATE"]);
      }));
  });

  describe("history (audit_log)", () => {
    test("records who made a change and keeps the earlier version", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        const visit = await addVisit("2027-01-11T08:30:00Z");
        await client.query("update visits set complaint = 'Corrected complaint' where id = $1", [visit]);
        const { rows } = await client.query(
          `select action, changed_by, old_row->>'complaint' as before, new_row->>'complaint' as after
           from audit_log where table_name = 'visits' and row_id = $1 order by id`,
          [visit],
        );
        expect(rows).toEqual([
          { action: "INSERT", changed_by: NURSE, before: null, after: "Test complaint" },
          { action: "UPDATE", changed_by: NURSE, before: "Test complaint", after: "Corrected complaint" },
        ]);
      }));

    test("refuses a change when nobody is named", () =>
      inRolledBackTransaction(client, async () => {
        await expect(addVisit("2027-01-11T08:30:00Z")).rejects.toThrow(/no user set/);
      }));

    test("keeps the history of parent contacts", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        const { rows } = await client.query(
          `insert into contacts (person_id, full_name, email) values ($1, 'New Contact', 'new@example.com') returning id`,
          [TOBI],
        );
        const history = await client.query(
          "select changed_by from audit_log where table_name = 'contacts' and row_id = $1",
          [rows[0].id],
        );
        expect(history.rows).toEqual([{ changed_by: NURSE }]);
      }));

    test("never copies the PIN into the history", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        await client.query("update app_users set pin_hash = 'secret-hash' where id = $1", [NURSE]);
        await client.query("update app_users set role = 'nurse', full_name = 'Renamed Nurse' where id = $1", [NURSE]);
        const { rows } = await client.query(
          `select old_row ? 'pin_hash' as old_has_pin, new_row ? 'pin_hash' as new_has_pin
           from audit_log where table_name = 'app_users' and row_id = $1 and action = 'UPDATE'`,
          [NURSE],
        );
        // The PIN-only change writes nothing. The rename writes one entry, without the PIN.
        expect(rows).toEqual([{ old_has_pin: false, new_has_pin: false }]);
      }));

    test("updates a person's last-edited time by itself", () =>
      inRolledBackTransaction(client, async () => {
        await actAs(client, NURSE);
        await client.query("update people set updated_at = '2000-01-01' where id = $1", [TOBI]);
        const { rows } = await client.query("select updated_at > now() - interval '1 minute' as fresh from people where id = $1", [TOBI]);
        expect(rows[0].fresh).toBe(true);
      }));
  });

  test("db/schema.sql builds the same tables, triggers and functions as the migrations", () =>
    inRolledBackTransaction(client, async () => {
      await client.query("create schema schema_check");
      await client.query("set local search_path to schema_check, public");
      const sqlText = readFileSync("db/schema.sql", "utf8").replace(/^(begin|commit);$/gm, "");
      await client.query(sqlText);

      const shape = async (schemaName: string) => {
        const columns = await client.query(
          `select table_name, column_name, data_type, is_nullable, column_default
           from information_schema.columns where table_schema = $1
           order by table_name, column_name`,
          [schemaName],
        );
        const triggers = await client.query(
          `select event_object_table, trigger_name, event_manipulation, action_timing
           from information_schema.triggers where trigger_schema = $1
           order by 1, 2, 3`,
          [schemaName],
        );
        const functions = await client.query(
          `select routine_name from information_schema.routines where routine_schema = $1 order by 1`,
          [schemaName],
        );
        return { columns: columns.rows, triggers: triggers.rows, functions: functions.rows };
      };

      expect(await shape("schema_check")).toEqual(await shape("public"));
    }));
});
