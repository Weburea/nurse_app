# Project rules: School Nurse App

Read this file before every task, then `docs/progress.md` to see where we are. More detail is in `docs/`. If a request conflicts with a rule here, say so before writing code.

## What we are building
A web app that looks and feels like a phone app. It replaces the school nurse's paper books: she logs visits by voice or by tapping, gets reminded to check back on people, and prints clear reports.

Users: one nurse (main user) and the head of department (reads reports). Records cover pupils and staff.

## Stack
- Next.js (App Router) with TypeScript, Tailwind CSS
- Neon Postgres (not MySQL) with Drizzle ORM. `db/schema.sql` is the source of truth for tables
- Better Auth for login
- Gemini as the main AI, Groq as the backup
- QStash for timed reminders, Web Push for phone notifications
- Hosted on Vercel, code on GitHub

Do not add another service or a large package without asking first.

## Folder structure
```
app/
  (auth)/sign-in/        sign in, first-time setup, PIN unlock
  (app)/today/           today's log, check-backs due
  (app)/people/          list, profile, add, import
  (app)/visits/          new visit, visit detail, updates
  (app)/reports/         daily, weekly, monthly, compare, lists
  (app)/more/            settings, reminders, users, legal pages
  api/ai/                voice and text to a proposed action
  api/reminders/fire/    called by QStash when a reminder is due
  print/                 print-only report pages
components/ui/           buttons, inputs, cards, bottom sheet
components/              feature components
lib/ai/                  provider switch, prompts, action schemas
lib/db/                  client and queries
lib/auth/                sessions, roles, PIN
lib/reminders/           create, move, cancel, send
lib/reports/             report queries and totals
db/                      schema.sql, seed.sql (invented people only)
docs/                    prompts, progress, design, flow, AI and reminders, legal drafts
design-reference/        template screenshots, on this computer only, never committed
public/                  icons, manifest, service worker
tests/
```

## Rules that must not be broken
1. **No real records in the repo.** Tests, seeds, screenshots and prompts use invented people only.
2. **No secrets in code.** Keys live in `.env.local` and in Vercel settings. Never use the `NEXT_PUBLIC_` prefix on a secret.
3. **AI never saves by itself.** It proposes an action, the nurse sees it, she taps Save.
4. **AI never gives medical advice.** No diagnosis, no dose suggestion, no treatment suggestion. It records what the nurse said.
5. **AI never does the counting.** Totals come from SQL. AI only puts them into words.
6. **Blank does not mean "none".** If allergies or consent are not recorded, show "Not recorded", never "None".
7. **Nothing disappears.** Edits and undo keep the old version in `audit_log`. Removing a visit sets `removed_at`.
8. **Check access on the server** for every page, action and API route. Hiding a button is not security.
9. **Notifications show no names or health details.** Say "Check-back due". Details appear after the app is unlocked.
10. **Real records need a paid Gemini key.** The free key is for invented data only.

## Look and feel
Follow `docs/design.md` for colours, type, spacing and components.
- Design for a 360px wide phone first, then tablet and desktop
- Bottom menu: Today, People, New visit (centre, larger), Reports, More
- Touch targets at least 44px. Body text at least 16px
- Use bottom sheets for quick choices. Keep the main button within thumb reach
- Show skeleton screens while loading. Keep typed text if the internet drops
- Plain English on every label. No emojis
- Allergies always show in the same place, in words as well as colour

## Code standards
- TypeScript strict mode, no `any`
- Validate every input on the server with Zod, including AI output
- Server Components by default. Use Client Components only for interaction
- Store times in UTC (`timestamptz`), show them in Africa/Lagos, format DD/MM/YYYY and 12-hour time
- Small files, clear names, comments only where the reason is not obvious
- Write tests for: medicine check, reminders, undo, report totals, role access

## Git
- `main` is always working. Build on branches named `feature/...` or `fix/...`
- Commit messages say what changed: `Add check-back reminder to visit`
- Before each commit, run type check, lint and tests

## Working with me
I am a designer and developer, and some of these services are new to me. Explain in plain words and give baby steps.

- When I say "Do prompt 5", open `docs/prompts.md`, read prompt 5 and do **only** that one
- Start by telling me in 3 to 6 short lines what you will do. Then do it
- If you need me to click something on a website, give numbered steps, one action each, and wait for me
- Never ask me to paste a key into the chat. Tell me which line of `.env.local` to put it on
- Never print the values in `.env.local`. To check a key, report only "filled in" or "missing"
- Check the current official documentation before using a library or service. Do not rely on memory for version details
- Ask before changing the database structure, deleting files, adding a service or changing a rule in this file
- If something fails twice, stop and explain the cause and the options

At the end of each prompt:
1. Run the type check, lint, tests and build, and fix what fails
2. Update `docs/progress.md`
3. Commit with a clear message. When all checks pass, merge the branch into `main` and push, but only if the repository is private
4. Tell me what to test on my phone, what you could not test, and which prompt is next
