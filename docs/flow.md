# App flow

## 1. Login
The nurse should sign in rarely and unlock quickly.

**First time only**
1. The nurse creates an invite link and sends it to the person herself. It works once and expires after 48 hours. There is no public sign-up. The very first nurse account is made with a script on the developer's computer.
2. The user sets a password.
3. The user sets a 6-digit PIN.
4. The app shows how to add it to the home screen.
5. The user opens it from the home screen and taps "Turn on reminders".
6. A test notification confirms it works.

**Every day**
- She stays signed in for 30 days. Each use renews it.
- After 10 minutes without use, the app locks and asks for the PIN.
- After 5 wrong PINs, it asks for the full password.
- The lock is checked on the server, so refreshing the page does not skip it.
- "Sign out of all devices" is under More, for a lost phone.
- Forgotten password: the nurse can make a one-time reset link for the head. The developer's script makes one for the nurse.

If the app locks while she is typing, the draft is still there after unlocking.

## 2. Roles
| | Nurse | Head |
|---|---|---|
| Log and edit visits | Yes | No |
| See full health profiles | Yes | No |
| See and print summary reports | Yes | Yes |
| Reports with names | Yes | Only if the school allows it |
| Invite users | Yes | No |

## 3. Screens

### Today
- Check-backs due, with overdue ones first
- Open visits
- Today's log, newest first
- Microphone button for voice

### New visit
1. Choose the person. Allergies and conditions show at once.
2. Choose complaint, place, cause and action, or speak.
3. If a medicine is given, the medicine check runs: allergies, parent consent, last time given.
4. Set a check-back time, or choose "No check-back needed".
5. Review and save.

If consent is missing or refused, the app warns and asks for a reason before saving. The nurse decides, not the app.

### Visit detail
One visit holds many timed updates, such as morning, afternoon and closing. She can add an update, correct something, mark the parent informed, or close the visit.

### People
Search, filter by class or staff, and open a profile. The profile holds health details, contacts, medicine consent and past visits. Gaps show as "Not recorded".

### Reports
| Report | Contents |
|---|---|
| Daily log | Same columns as the paper book, with a signature line |
| Weekly / monthly | Totals first, then common complaints, pupils and staff, then the table |
| Compare | Two weeks or two months side by side, with the difference |
| One person | Visit history for a parent |
| Hospital summary | Health profile, current incident, medicines given and times |
| Lists | By class, allergies, medicine consent |

Every report can be printed or saved as PDF on A4. Each one shows the school name, date range, who made it, and page numbers. A parent report contains that person only.

### More
Settings, reminders, users, import, privacy notice, terms of use, sign out.

## 4. End of day
At the closing time set in settings, the app lists open visits, missed check-backs and parents not yet informed. She clears the list, then prints or saves the daily log.
