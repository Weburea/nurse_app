# Accounts and keys

You do not need everything on day one. Create each account just before the prompt that uses it. Websites move their buttons, so if a name differs, look for the closest match or ask Claude Code.

| Account | What it does here | Needed before |
|---|---|---|
| GitHub | Keeps the code | Prompt 1 |
| Vercel | Puts the app on the internet | Prompt 5 |
| Neon | Stores the records | Prompt 6 |
| Gemini | Understands speech and text | Prompt 15 |
| Groq | Takes over if Gemini fails | Prompt 17 |
| QStash (Upstash) | Alarm clock for reminders | Prompt 19 |

## Where keys go
A key is a password for a service.

- **On your computer:** in the file `.env.local`. It never goes to GitHub.
- **On the live app:** in Vercel, under your project's Settings, then Environment Variables. After changing one, redeploy.
- **Never:** in the chat, in a screenshot, in the code or on WhatsApp.

If a key leaks, delete it on that service's website and create a new one.

## GitHub: make the repository private
1. Open github.com/Weburea/nurse_app
2. Open **Settings** (of the repository, not your account)
3. Scroll to the bottom, to **Danger Zone**
4. Choose **Change visibility**, then **Make private**, and confirm

## Vercel
1. Go to vercel.com and choose **Sign up**
2. Choose **Continue with GitHub**
3. Stop there. Prompt 5 guides you through adding the project

## Neon (the database)
Neon is Postgres. You do not need MySQL.
1. Go to neon.com and sign up
2. Create a project and name it `nurse-app`
3. Choose the region closest to where Vercel will run the app. If unsure, ask Claude Code
4. Press **Connect** and copy the connection string. It starts with `postgresql://`
5. Paste it after `DATABASE_URL=` in `.env.local`

## Gemini
1. Go to aistudio.google.com and sign in with a Google account
2. Choose **Get API key**, then create a key
3. Paste it after `GEMINI_API_KEY=` in `.env.local`

Leave `GEMINI_MODEL` empty. Prompt 15 chooses it from Google's current list.

The free key is for invented names only. Turn on billing before real records.

## Groq
This is Groq with a **q**, not Grok from X.
1. Go to console.groq.com and sign up
2. Open **API Keys** and create one
3. Paste it after `GROQ_API_KEY=` in `.env.local`
4. Open **Settings**, then **Data Controls**, and turn on **Zero Data Retention**

## QStash
**What it is:** an alarm clock for the app. Web apps on Vercel sleep when nobody uses them, so the app cannot wake itself at 10:00. When the nurse says "remind me at 10", the app tells QStash "call me at 10". QStash calls, and the app sends the alert to her phone. It receives a reminder number only, never a name.

On your computer you need no account, because `QSTASH_DEV=true` runs a small test version. For the live app:
1. Go to console.upstash.com and sign up
2. Open the **QStash** tab
3. Find these three values: `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`
4. Add all three in Vercel's Environment Variables
5. Do **not** add `QSTASH_DEV` in Vercel
