# Progress

Update this file at the end of every prompt.

**Next prompt:** 12
**Live address:** https://nurse-app-rust.vercel.app

| Prompt | Status | Notes |
|---|---|---|
| 1 Understand and check | Done | Git connected to GitHub on `main`. Node 24 LTS and Git 2.47 installed |
| 2 Create the app | Done | Next.js 16.5, Tailwind 4, ESLint, Vitest. Plain page says "School Nurse App" |
| 3 Colours and parts | Done | 16 parts in `components/ui/`, shown at /design (hidden on the live app). Logo saved. Approved on iPhone 13 Pro view |
| 4 Menu and screens | Done | Bottom menu on phones, pill bar on desktop, 5 screens with empty states, installable with icons |
| 5 Put it online | Done | Vercel, auto-deploys from `main`. APP_URL set. Hidden from search engines (robots.txt, noindex tag and header). Checked on iPhone 14 Pro view |
| 6 Database | Done (Vercel DATABASE_URL step with owner) | Neon project nurse-app in AWS Frankfurt. Branches: production (real, empty) and test (invented people). 2 migrations. 30 tests pass |
| 7 Sign in | Done, live | Better Auth 1.7, no public sign-up, invite (48 h) and reset (24 h) links, 30-day sessions, sign out of all devices, 5 tries per 5 minutes. 47 tests pass |
| 8 PIN and roles | Done | 6-digit PIN on first sign-in, home screen guide, lock after 10 minutes (server and phone), 5 wrong PINs signs out that device, nurse-only People and visits. 63 tests pass |
| 9 People | Done | List with search and filters, full profile with allergies and conditions first, add and edit with similar-name warning, mark as left. 86 tests pass |
| 10 Import | Done | People, Import: choose CSV (read on the device only), match columns, choose date order, check rows, import, undo whole import. Example file with 10 invented people. 106 tests pass |
| 11 Log a visit | Done | New visit: pick person (allergies and conditions at once), tap complaint, place, cause, first aid, follow-up, then temperature and notes; time defaults to now; review before saving; asks about future or out-of-hours times; double Save makes one visit. Quick choices editable in More. 121 tests pass |
| 12 Updates and undo | Not started | |
| 13 Medicine check | Not started | |
| 14 Today dashboard | Not started | |
| 15 AI by typing | Not started | |
| 16 AI by voice | Not started | |
| 17 Backup AI | Not started | |
| 18 Reminders | Not started | |
| 19 Phone alerts | Not started | |
| 20 Daily report | Not started | |
| 21 Other reports | Not started | |
| 22 AI help everywhere | Not started | |
| 23 Settings and legal | Not started | |
| 24 Full check | Not started | |

## Known problems
- **The GitHub repository is public for now**, at the owner's request (22/12/2026). This goes against README.md and the push rule in CLAUDE.md. It is acceptable only while the repo holds no keys and no real records, which is always required anyway. Make it private before real records are used, and ask the owner at each push until then.

## To do in a later prompt
Agreed in prompt 1. Ask before each database change, as usual.

- **Later:** Vercel Preview deployments have no `DATABASE_URL` yet. When a preview needs data, give Preview the **test** branch's pooled address, never the real one.
- **Prompts 8, 10, 11, 12, 23:** add the tables or columns each one needs (wrong-PIN count and lock time, import batch for undo, double-save guard, edit version, settings). Each prompt asks before changing the database.
- **Prompt 10:** allow the invented example CSV in Git (for example `!tests/fixtures/*.csv`), because `.gitignore` ignores every `*.csv`. Ask about all the form fields listed in `docs/decisions.md`.
- **Prompt 14:** decide whether open visits get their own section on Today (flow.md) or only a number (design.md).
- **Prompt 23:** reword the privacy notice. Parents do not sign in. They see their own child's record only through a report the nurse shares.

## Decisions made while building
- Commands: `npm run dev` (start), `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
- `next.config.ts` allows this computer's own Wi-Fi addresses, so a phone on the same Wi-Fi can open the dev server. Next.js 16 blocks other devices otherwise.
- `AGENTS.md` comes from Next.js and is re-added by `next dev`. It says to read the guide in `node_modules/next/dist/docs/` before writing Next.js code, because version 16 differs from older versions. `CLAUDE.md` stays the main rules file.
- Tests live in `tests/` and use Vitest. Vitest cannot test async Server Components, so those will need browser tests later.
- School hours: 8:00 AM to 3:30 PM Nigeria time. End-of-day list defaults to 3:30 PM. See `docs/decisions.md`.
- `design-reference/` images are for mood only. Leave out their stars, percentages, red and green arrows and photos, as `docs/design.md` says. Phone layout comes first.
- Tailwind's default colours, text sizes, corners and shadows are switched off in `app/globals.css`, so only the `docs/design.md` values can be used.
- Added an input border colour `#7D8899`, because the hairline `#E3E8EF` fails contrast on input outlines.
- The logo loses its navy cross on a navy background. The home screen icon (prompt 4) should put it on white.
- Number cards show the label under the number, so it fits on a 360px phone.
- Bottom sheet and dialog use the browser's own `<dialog>`, which handles focus, the Escape key and the dimmed page.
- No service worker yet. Next.js 16 docs confirm installing works without one. It arrives in prompt 19 for notifications only, and must never store health records.
- Icons are made from `public/brand/logo.svg` on white: `public/icons/` (192, 512, maskable 512), `app/apple-icon.png` (180), `app/icon.svg` (browser tab), `public/brand/icon.png` (1024). The starter Next.js favicon was removed. To remake them after a logo change, ask Claude Code to render them again.
- "/" sends you to /today. Login will be added in front of it in prompt 7.
- Screens live in `app/(app)/`. The bell and profile sit in each screen's header on phones, and in the top bar on desktop.
- The black "N" circle in the corner is the Next.js tool on your computer only. It does not appear on the live app.
- **Database:** Neon project `nurse-app`, region AWS Europe (Frankfurt), Postgres 18. The region cannot be changed later. Vercel functions also run in Frankfurt (`vercel.json`), so the app and database sit side by side.
- **Branches:** `production` holds real records only and has no seed. `test` holds invented people only, never expires, and is reloaded with `npm run db:seed:test` (the script refuses to touch the real branch).
- **.env.local lines:** `DATABASE_URL` (line 7, pooled, used by the app), `DATABASE_URL_UNPOOLED` (line 9, direct, used for migrations), `DATABASE_URL_TEST` (line 11, test branch, direct, used by tests and the seed). Only `DATABASE_URL` goes into Vercel.
- **Changing the database:** edit `db/schema.sql`, run `npx drizzle-kit generate --custom --name=what_changed`, write the SQL in the new file, then `npm run db:migrate:test`, `npm run db:migrate`, and pull `lib/db/schema.ts` again. A test checks that `schema.sql` and the migrations match.
- **Writes:** every change goes through `writeAs(userId, tx => ...)` in `lib/db/write.ts`. The database refuses changes to recorded tables without a user (agreed 22/12/2026), and keeps history of contacts, reminders and app_users without the PIN hash.
- Drizzle stays on the stable 0.45 line. Version 1 was still a release candidate on 22/12/2026.
- Connections use `sslmode=verify-full` (set in code), because `pg` is changing what `require` means.
- Database tests run on the test branch inside transactions that are rolled back. They skip when `DATABASE_URL_TEST` is missing.
- **Sign-in:** Better Auth 1.7 (`lib/auth/config.ts`). Tables `auth_users`, `auth_sessions`, `auth_accounts`, `auth_verifications`, `auth_rate_limits` (migration 0002, agreed 22/12/2026). Passwords at least 10 characters, hashed with scrypt.
- **No public sign-up.** The first nurse: `npm run create-nurse` (add `-- --test` for the test branch). The nurse invites the head from More. Invite links last 48 hours, reset links 24 hours (agreed 22/12/2026). Both work once and only a hash is stored (`one_time_links`). The developer makes a reset link for the nurse with `npm run reset-link -- name@example.com`.
- **Sessions** last 30 days and renew once a day of use. "Sign out of all devices" is under More.
- **Wrong passwords:** 5 tries per 5 minutes per address, counted in the database. The sign-in form must go through `/api/auth/sign-in/email`, because server-side `auth.api` calls skip the limit. The Vercel header `x-vercel-forwarded-for` is read first.
- **Access:** `proxy.ts` only checks for a cookie (quick gate). The real check is `requireUser()` and `requireRole()` in `lib/auth/session.ts`, used by the (app) layout, the More page and every server action. Every new page, action and API route must call it too.
- **On this computer, `DATABASE_URL` (line 7) should be the TEST branch, pooled**, so local runs never touch real records. The Vercel `DATABASE_URL` is the production branch, pooled. The real branch is recognised by `DATABASE_URL_UNPOOLED` (line 9).
- `BETTER_AUTH_SECRET` on this computer was generated into `.env.local`. Vercel has its own, different secret.
- **PIN lock:** `auth_sessions.last_active_at` and `pin_failures` (migration 0003, agreed 22/12/2026). The server (`checkAccess` in `lib/auth/access.ts`) decides signed-out, needs-pin, locked or ok for every page, action and API route. Use counts as activity, recorded at most every 30 seconds. After 10 minutes without use the device is locked. 5 wrong PINs sign out that device only (agreed 22/12/2026).
- **The PIN** is mixed with `BETTER_AUTH_SECRET` before scrypt hashing, so a copy of the database alone cannot be used to guess it. Easy PINs (111111, 123456, 654321) are refused. Changing `BETTER_AUTH_SECRET` makes every PIN invalid, so everyone would set a new one.
- **Keeping typed text:** the lock screen (`components/app-lock.tsx`) covers the page with a full-screen dialog instead of leaving it, so unsaved typing is still there after unlocking. A refresh while locked goes to `/unlock`, then back to the same page.
- **Roles:** `lib/auth/roles.ts` holds the table from `docs/flow.md`. People and visits pages are wrapped in `RequirePermission` (server). Data functions check the role themselves (`getPersonProfile` in `lib/db/people.ts`). API routes use `apiUser()` (401 signed out, 423 locked or no PIN, 403 wrong role). The head's menu shows Today, Reports and More.
- **IDs from the address** are checked with `z.guid()`, not `z.uuid()`, because the invented test IDs are not version-4 UUIDs.
- A first, short profile page exists at `/people/[id]` and an API at `/api/people/[id]`, both nurse only. Prompt 9 builds the full People area on top of them.
- **People area:** list (`/people`, search and filters in the address), profile (`/people/[id]`), add (`/people/new`), edit (`/people/[id]/edit`). Data functions in `lib/db/people.ts` check the nurse role themselves.
- **Blank is not none:** `lib/people/display.ts` decides the words. Allergies use `allergy_status`. Free-text details show "Not recorded" when blank and "None" only when someone wrote None. Immunisations: no list means not recorded, an empty list means none. "Listed" with nothing listed shows "Not recorded".
- **Medicine consent** is stored per school year (September to August, Lagos time) for the four medicines on the parent form plus the emergency inhaler. Choosing "Not recorded" removes that year's answer.
- **Similar names:** `lib/people/similar.ts` ignores titles and word order, and allows one slip per four letters. Saving a new name that looks like someone else's asks the nurse to confirm they are a different person.
- **Leaving:** "Mark as left" hides a person from lists (and later from New visit). Nothing is deleted, and Undo brings them back.
- The test seed now uses the current school year, so consent tests keep working after August.
- **Database pool** listens for dropped connections and has a 10-second connect timeout, so a network drop cannot crash the server.
- **Network note:** tests and local runs reach Neon in Frankfurt over the internet. A slow or dropped connection shows as `ETIMEDOUT`. Run again; it is not a code fault.
- **Parent form fields (agreed 22/12/2026, migration 0004):** people gained prescriptions, mobility_needs, menstruation, allergy_notes (the parent's own words), parent_form_at, agreements_accepted, notebook_number and import_batch_id. Blood group may be `unknown` (the parent's "Not known"), different from blank. The physician is saved as a contact with relation "Doctor", only when a phone number is given. Unticked medicine boxes on an answered form count as refused; a blank answer saves nothing (not recorded).
- **Import:** `lib/import/` reads the CSV, matches columns, reads dates and answers. The file is read in the browser and never uploaded or kept. The server checks every row again (`lib/import/schema.ts`) and saves the whole import in one transaction (`lib/db/imports.ts`). "Undo" removes everyone from that import unless a visit has been logged for one of them. Removed records stay in the history.
- **Example file:** `tests/fixtures/parent-form-example.csv` (10 invented people). `.gitignore` allows CSV files in `tests/fixtures/` only.
- **Connection problems:** pages show "The records could not be reached" with Try again (`app/(app)/error.tsx`, `app/(auth)/error.tsx`). On this computer, the DNS service 8.8.8.8 sometimes times out; 1.1.1.1 works. This is the network, not the app.
- **Test names** that must not look alike use letters only (`uniqueWord()` in the People tests), because similar-name checks ignore numbers.
- **Quick choices (agreed 23/12/2026, migration 0005):** `quick_choices` holds the New visit buttons (complaint, place, cause, first aid, follow-up). Starter lists come from the paper log's layout. The nurse adds, renames, reorders and hides them at More, Quick choices. Hidden items stay in old visits. Edits are kept in the history; the starters were added before the history trigger, because a migration has no user.
- **New visit** (`components/visits/new-visit-form.tsx`): several taps become one log line ("Headache, Cough"), like the paper book. Medicines and check-back times are left for prompts 13 and 18; "Decide later" leaves `check_back_choice` as not_chosen.
- **Times:** stored in UTC, shown in Lagos as "Tuesday 22/12/2026, 9:30 AM" (`lib/visits/rules.ts`). A time more than 5 minutes ahead, before 8:00 AM, after 3:30 PM, or at a weekend needs "Yes, this time is right", checked on the server too.
- **Double Save:** the owner did not want a new column (23/12/2026). Instead the save takes a short per-person lock, and an identical visit by the same nurse in the last 10 minutes is returned instead of creating another. Tested with two saves at the same moment.
- **Typed text and the internet:** the form lives only in the page's memory, never in device storage, so no health details stay on the device. If a save fails, it says "Not saved yet" and keeps everything. A full page refresh loses unsaved entries.
- **esbuild** inside drizzle-kit was damaged on this computer (23/12/2026: 1.5 MB instead of 10 MB). Fixed by reinstalling it from the lockfile. If drizzle-kit says "The service was stopped" again, do the same.
- **Builds need the internet** for the Inter font (Google Fonts). A `next/font` error during build is the network, not the code.
- **Quick choices reorder by drag and drop** (owner's request, 23/12/2026) with `@dnd-kit/core` 6.3, `@dnd-kit/sortable` 10 and `@dnd-kit/utilities` 3 (the stable line; `@dnd-kit/react` was still 0.x). A grip handle on each item: mouse drags after a small move, touch needs a short press and hold so scrolling never moves items, and the keyboard works (Space, arrows, Space). The new order is saved in one step (`reorderChoices`) and only changed rows are written to the history. The up and down arrows were removed.
