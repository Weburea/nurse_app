# AI assistant and reminders

## 1. From voice to a saved record
1. The nurse taps the microphone and speaks.
2. The server sends the audio to Gemini. If Gemini fails, times out or is at its limit, the server uses Groq: speech to text first, then a text model.
3. The AI returns one action in a fixed format. The server checks it with Zod.
4. The app matches the name to a person. If two people fit, it asks which one. It never guesses.
5. The nurse sees the filled-in form, edits it if needed, and taps Save.
6. An Undo button shows after saving. Undo is also available later from the visit.

If both AI services fail, the normal form opens with nothing lost.

Audio is deleted once it has been turned into text. It is never stored.

## 2. Actions the AI may propose
| Action | Example |
|---|---|
| `create_visit` | "Tobi has a headache, noticed in class" |
| `add_update` | "Tobi is feeling better" |
| `edit_visit` | "Change the time to 11:30" |
| `undo_last` | "Undo that" |
| `create_reminder` | "Remind me to check Tobi at 10" |
| `move_reminder` | "Move it to 10:30" |
| `complete_reminder` | "I've checked on Tobi" |
| `answer_question` | "Who is still open today?" |
| `write_summary` | "Summarise this week for my head" |

For questions and summaries, the server runs a fixed query first and gives the results to the AI. The AI never writes SQL.

## 3. What the prompt must say
- Record only what was said. Leave anything not mentioned empty.
- Do not diagnose, or suggest a medicine, dose or treatment.
- If the dose, time or name is unclear, mark it as unclear so the form highlights it.
- Send only what the task needs. Do not send full health profiles.

## 4. Check-back reminders
**Example:** Tobi rests at 9:30. The nurse says "remind me to check him at 10".

1. The reminder is saved in the database for 10:00.
2. The server asks QStash to call the app at 10:00.
3. At 10:00 QStash calls `/api/reminders/fire`. The app checks the signature, then checks the reminder is still pending and has not been moved.
4. The phone shows "Check-back due". No name appears on the lock screen.
5. She taps it, unlocks, and sees Tobi's visit with four choices: **Add update, 10 more minutes, Done, Cancel**.
6. If she does nothing, it repeats after 10 and 20 minutes, then stays at the top of Today as overdue.

**Rules**
- If the time has already passed, ask. Do not assume tomorrow.
- Moving a reminder raises its `version`. An old call with a lower version is ignored.
- Closing a visit cancels its reminders.
- The Today screen always reads reminders from the database, so a failed notification never hides one.

## 5. When the nurse forgets
The app also points out gaps. These are fixed rules, not AI decisions:
- A visit is still open at closing time
- A medicine was recorded but no update followed. She sets the waiting time in settings
- A visit was saved with no check-back choice
- A pupil's parent has not been marked as informed

The wording is always a prompt to look: "No update since 9:30". It never says what care to give.

## 6. Why QStash
Vercel's free plan runs scheduled jobs only once a day, which cannot do a 10:00 reminder. Checking the database every few minutes would keep Neon awake and use up its free hours. QStash calls the app only when a reminder is due. Its free plan allows a delay of up to 7 days.

## 7. iPhone limit
On iPhone and iPad, notifications work only on iOS 16.4 or later, and only after the app has been added to the home screen and opened from there. Setup must walk the nurse through this.

A phone that is off, offline or on silent can still miss an alert. This is a memory aid, not an emergency alarm.
