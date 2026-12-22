# What was decided before coding

This replaces the earlier planning chat. Read it once at the start.

## The problem
The school nurse writes the same details in several places: a parent form, a small notebook of health details, and a long daily log book. She wants to stop writing by hand, record by voice, be reminded of check-backs, and print clear reports for parents, a hospital and her head of department.

## What the paper records hold
- **Parent form (Google Form):** name, gender, date of birth, class, parent name, blood group, conditions, vaccines, surgery, prescriptions, allergies, dietary needs, mobility, menstruation, physician, asthma permission, medicine permission, and agreement to school policies
- **Small notebook:** serial number, name, sex, date of birth, blood group, genotype, surgical history, medical history, approved medicines, allergies
- **Daily log:** date, time, name of pupil or teacher, gender, description of injury or ailment, cause, where it happened, first aid given, follow-up or referral, name and signature of first aider

The database covers the main fields. These are on the paper records but not yet in the tables. Ask about all of them at the import step (prompt 10):
- From the form: physician, mobility, asthma permission, prescriptions, menstruation, agreement to school policies
- From the notebook: serial number, approved medicines (may fit `medicine_consents`)

## School hours
All times are Nigeria time (Africa/Lagos).
- School starts at 8:00 AM
- Normal classes end at 2:30 PM
- Extra classes end at 3:30 PM for some pupils

Use 8:00 AM to 3:30 PM as school hours when asking about a visit time outside school hours. The end-of-day list (closing time) defaults to 3:30 PM, changeable in settings.

## Decisions
| Decision | Why |
|---|---|
| Web app, not a store app | One version for phone and computer, no app store |
| Must feel like a phone app | The nurse will mostly use her phone |
| Next.js, Neon, Vercel | The developer knows React and Next.js. Neon wakes by itself after a quiet period |
| Postgres, not MySQL | Neon is a Postgres service |
| AI is in the first version | Voice recording is a main feature, not an extra |
| Gemini first, Groq as backup | The app keeps working if one fails |
| AI proposes, the nurse saves | Voice can mishear names, times and doses |
| Pupils and staff in one log | The paper log already holds both |
| One visit has many updates | Morning, afternoon and closing-time updates |
| Check-back reminders are a main feature | The nurse can forget to check on someone |
| QStash for timing | Vercel's free plan runs timed jobs only once a day |
| Stay signed in, unlock with PIN | Quick for the nurse, private on a shared computer |
| No email service yet | Invites are links and reports are shared as PDF files |

## Reports wanted
Daily, weekly, monthly, comparison of two weeks or months, one person, hospital summary, and lists.

## Still to answer
- The nurse's usual complaints, places and first-aid actions
- May the head see names in reports?
- App name and logo
- Will the school pay for hosting once real records are used?
