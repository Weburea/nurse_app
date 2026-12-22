// Checks that the database can be reached. Prints no addresses or passwords.
import pg from "pg";

process.loadEnvFile(".env.local");
const key = process.argv[2] ?? "DATABASE_URL_UNPOOLED";
const url = process.env[key];
if (!url) {
  console.log(`${key}: missing in .env.local`);
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
const { rows } = await client.query(`
  select current_database() as db,
         split_part(version(), ' ', 2) as postgres,
         current_setting('TimeZone') as tz,
         (select count(*) from information_schema.tables where table_schema = 'public')::int as tables`);
console.log(`${key}: connected | database ${rows[0].db} | Postgres ${rows[0].postgres} | ${rows[0].tables} tables in public`);
await client.end();
