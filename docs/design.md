# Design guide

The mood comes from the screenshots in `design-reference/`: calm grey page, white rounded cards, navy for the selected item, orange for the main action. Use them for mood and layout. Do not copy their logo, photos, text or screens. This is a nurse's app with its own identity.

## Colours
| Name | Value | Use |
|---|---|---|
| Page | `#F4F7FA` | Background |
| Card | `#FFFFFF` | Cards, sheets, inputs |
| Navy | `#081E3B` | Selected menu item, icon circles, headings |
| Text | `#0F1B2D` | Main text |
| Muted text | `#4B5768` | Labels and secondary text |
| Border | `#E3E8EF` | Hairlines between items |
| Input border | `#7D8899` | Outlines of inputs, chips and secondary buttons. The hairline colour is too faint (1.2:1) for a control, which needs 3:1 |
| Orange | `#F75B12` | Charts, icons, highlights, large shapes |
| Orange button | `#C2410C` | Main buttons with white text, orange text |

White text on the bright orange is hard to read at normal size, so buttons use the darker one.

| Status | Text | Background | Example |
|---|---|---|---|
| Alert | `#B42318` | `#FEF3F2` | Allergy, overdue, consent refused |
| Waiting | `#92400E` | `#FEF6E7` | Open visit, check-back due, not recorded |
| Good | `#166534` | `#ECFDF3` | Closed, parent informed, consent given |
| Info | `#1D4ED8` | `#EFF4FF` | New, staff |

Always pair a status colour with a word. Orange is the brand colour, so never use it to mean danger.

## Type and shape
- Font: Inter, through `next/font`
- Page title 24px, card title 18px, body 16px, label 14px. Nothing below 13px on screen
- Weights: 400, 500 and 600
- Cards: 16px corners. Buttons and inputs: 12px. Status labels and menu pills: fully round
- Spacing in steps of 4px. Card padding 16px on phones, 24px on desktop
- Very light shadow or a hairline border, not both
- Icons: Lucide, outline style

## Logo
- Files go in `public/brand/`: `logo.svg` (or PNG) and `icon.png` at 1024 x 1024
- Until they arrive, show the app name in navy text. Do not invent a school logo
- Keep the logo in one component, so replacing it changes every place
- The logo is in `public/brand/logo.svg`: an orange ring with a navy cross and an orange figure. Its navy parts disappear on a navy background, so always place it on white or the page grey
- Parts and tokens live in `components/ui/` and `app/globals.css`. See them all at `/design` while running the app on your computer

## Phone layout (design this first)
- Top: page title, reminders bell with a count, profile
- Bottom menu: Today, People, New visit, Reports, More. The selected item is a navy pill with icon and word. New visit is a larger orange button in the centre
- Tables become stacked cards. Never make her scroll sideways
- Forms open as full screens. Short choices open as bottom sheets
- Microphone button sits above the bottom menu on Today and inside New visit

## Desktop layout
- The menu moves to a centred pill bar at the top, like the reference
- Tables show as rows on a soft grey strip, with a status label and an actions menu

## Today dashboard
In this order on a phone:
1. **Four numbers:** visits today, still open, check-backs due, parents to inform
2. **Check-backs:** overdue first, each with Add update, 10 more minutes, Done
3. **Today's log:** time, person, complaint, status
4. **This week:** visits per day (bars), with today in orange and the rest in grey

On desktop, the numbers sit in one row, with check-backs beside the chart and the log below.

Tapping a number opens the matching list.

## Reports page
Visits over time (line), common complaints (horizontal bars), pupils and staff (one split bar), then the table. The main button is "Print or save PDF".

## Keep out
- Scores, stars or percentages on people
- Green and red arrows on visit numbers. More visits is not good or bad. Write "4 more than last week"
- Photos of children
- Charts that need colour alone to read
- Made-up numbers. If there is no data, show a helpful empty state

## Printed pages
White background, black text, A4, no menu or buttons. Table headings repeat on each page and rows do not split across pages.
