// Makes a one-time password reset link for any user, for example the nurse.
//   npm run reset-link -- nurse@example.com           real (production) branch
//   npm run reset-link -- nurse@example.com --test    test branch
// The link works once and expires after 24 hours (same as lib/auth/links.ts).
import { connect, newLinkToken, pickBranch } from "./lib/branch.mjs";

const RESET_HOURS = 24;

const email = process.argv.slice(2).find((a) => !a.startsWith("--"))?.trim().toLowerCase();
if (!email) {
  console.log("Say whose link to make: npm run reset-link -- name@example.com");
  process.exit(1);
}

const branch = pickBranch(process.argv);
const client = await connect(branch.url);
try {
  const { rows } = await client.query(
    `select a.id from app_users a join auth_users u on u.id = a.auth_user_id
     where u.email = $1 and a.active`,
    [email],
  );
  if (!rows[0]) {
    console.log(`No active user with the email ${email} on the ${branch.name} branch.`);
    process.exit(1);
  }

  const { token, hash } = newLinkToken();
  await client.query("begin");
  // Made by the developer on the user's behalf, so the user is recorded and created_by stays empty.
  await client.query("select set_config('app.user_id', $1, true)", [rows[0].id]);
  await client.query(
    `insert into one_time_links (kind, token_hash, user_id, expires_at)
     values ('reset', $1, $2, now() + make_interval(hours => $3))`,
    [hash, rows[0].id, RESET_HOURS],
  );
  await client.query("commit");
  console.log(`Reset link for ${email}. It works once, for ${RESET_HOURS} hours. Send it only to them:`);
  console.log(`${branch.base}/reset/${token}`);
} catch (error) {
  await client.query("rollback").catch(() => undefined);
  console.log(`No link made: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
