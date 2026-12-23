// Empties the TEST branch and loads db/seed.sql (invented people only).
// Refuses to run if DATABASE_URL_TEST points at the real (production) branch.
import { readFileSync } from "node:fs";
import pg from "pg";

process.loadEnvFile(".env.local");
const test = process.env.DATABASE_URL_TEST;
// The real branch is identified by its direct address. DATABASE_URL may point at the test branch on this computer.
const real = [process.env.DATABASE_URL_UNPOOLED].filter(Boolean);

if (!test) {
  console.log("DATABASE_URL_TEST is missing in .env.local");
  process.exit(1);
}
const host = (u) => new URL(u).hostname.replace("-pooler", "");
if (real.some((u) => host(u) === host(test))) {
  console.log("Refused: DATABASE_URL_TEST points at the real branch. Nothing was changed.");
  process.exit(1);
}

const url = new URL(test);
url.searchParams.set("sslmode", "verify-full");
const client = new pg.Client({ connectionString: url.toString() });
await client.connect();

// Replaces the invented people and their records. Sign-in accounts made with
// `npm run create-nurse -- --test` or by invite are kept, so you can still sign in locally.
// TRUNCATE skips row triggers, so emptying needs no user and writes no history.
await client.query(`
  truncate audit_log, reminders, medicines_given, visit_updates, visits,
           medicine_consents, contacts, allergies, people, import_batches, push_devices, one_time_links, auth_rate_limits
  restart identity cascade`);
await client.query("begin");
await client.query("select set_config('app.user_id', '00000000-0000-0000-0000-000000000001', true)");
await client.query(`delete from app_users where id in ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002')`);
await client.query(`delete from auth_users where id in ('test-nurse', 'test-head')`);
await client.query("commit");
await client.query(readFileSync("db/seed.sql", "utf8"));

const { rows } = await client.query(`
  select (select count(*) from people)::int as people,
         (select count(*) from visits)::int as visits,
         (select count(*) from daily_log where log_date = (now() at time zone 'Africa/Lagos')::date)::int as today,
         (select count(*) from audit_log)::int as history`);
console.log(
  `test branch loaded: ${rows[0].people} invented people, ${rows[0].visits} visits (${rows[0].today} today), ${rows[0].history} history entries`,
);
await client.end();
