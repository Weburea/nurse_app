// Creates a nurse account. There is no public sign-up, so the first nurse is made here.
//   npm run create-nurse            real (production) branch
//   npm run create-nurse -- --test  test branch
// The password is typed without being shown. Tests can pass NEW_NURSE_NAME, NEW_NURSE_EMAIL
// and NEW_NURSE_PASSWORD instead of typing.
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { hashPassword } from "better-auth/crypto";
import { connect, pickBranch } from "./lib/branch.mjs";

const MIN_PASSWORD_LENGTH = 10; // Same as lib/auth/config.ts

/** Reads a line without showing what is typed. Shows * for each character. */
function askHidden(question) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          stdout.write("\nCancelled.\n");
          process.exit(1);
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value) {
            value = value.slice(0, -1);
            stdout.write("\b \b");
          }
          continue;
        }
        value += ch;
        stdout.write("*");
      }
    };
    stdin.on("data", onData);
  });
}

async function askDetails() {
  const { NEW_NURSE_NAME: name, NEW_NURSE_EMAIL: email, NEW_NURSE_PASSWORD: password } = process.env;
  if (name && email && password) return { name, email, password, confirm: password };

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const fullName = (await rl.question("Nurse's full name: ")).trim();
  const address = (await rl.question("Nurse's email: ")).trim();
  rl.close();
  const pass = await askHidden(`Password (at least ${MIN_PASSWORD_LENGTH} characters): `);
  const again = await askHidden("Type the password again: ");
  return { name: fullName, email: address, password: pass, confirm: again };
}

const branch = pickBranch(process.argv);
console.log(`Creating a nurse account on the ${branch.name} branch.`);

const details = await askDetails();
const email = details.email.toLowerCase();
const problems = [];
if (details.name.length < 2) problems.push("Enter the full name.");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push("Enter a valid email.");
if (details.password.length < MIN_PASSWORD_LENGTH) problems.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
if (details.password.length > 128) problems.push("Use 128 characters or fewer.");
if (details.password !== details.confirm) problems.push("The two passwords are not the same.");
if (problems.length) {
  console.log(`Not created. ${problems.join(" ")}`);
  process.exit(1);
}

const client = await connect(branch.url);
try {
  const taken = await client.query("select 1 from auth_users where email = $1", [email]);
  if (taken.rowCount) {
    console.log("Not created. This email already has an account.");
    process.exit(1);
  }

  const appUserId = randomUUID();
  const authUserId = randomUUID();
  const passwordHash = await hashPassword(details.password);

  await client.query("begin");
  // The new nurse is recorded as the one who created her own account.
  await client.query("select set_config('app.user_id', $1, true)", [appUserId]);
  await client.query(
    "insert into auth_users (id, name, email, email_verified) values ($1, $2, $3, true)",
    [authUserId, details.name, email],
  );
  await client.query(
    `insert into auth_accounts (id, account_id, provider_id, user_id, password)
     values ($1, $2, 'credential', $2, $3)`,
    [randomUUID(), authUserId, passwordHash],
  );
  await client.query(
    "insert into app_users (id, auth_user_id, full_name, role) values ($1, $2, $3, 'nurse')",
    [appUserId, authUserId, details.name],
  );
  await client.query("commit");
  console.log(`Nurse account created for ${email}. Sign in at ${branch.base}/sign-in`);
} catch (error) {
  await client.query("rollback").catch(() => undefined);
  console.log(`Not created: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
