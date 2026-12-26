# A-11b-05 UI code 1: account, booking and the live turn

Status: Done (#355, 2026-12-25) · Tier: T0 (authentication and patient data on screen) · Branch: `feat/A-11b-05-ui-account-booking-and-turn` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), criteria 1–11, 13–20, 27–31, 33, 34, 36–40, 42–47, 51, 52, 57–60, 62, 63, 71–75 on screen · Decisions: ADR-0038, ADR-0046, ADR-0047, OD-281
Needs: A-11b-02 and A-11b-04.

## Goal
Reem signs in, links her daughter, takes a number at home and is called to the right room.

## Plan
**Part 1: start and family:** sign-in, claim, birth year, charts found, consent by code.
**Part 2: finding and booking:** search, doctor, the booking steps on A-11a's routes, share and permission.
**Part 3: the day:** home, «مواعيدي», the live turn, self check-in, offline confirm and cancel.
**Part 4: notifications and settings:** the «مواعيد» channel, buttons with their 10 seconds, the ongoing turn, inbox, devices, battery guide, deletion.

Tests written first: each state against the approved drawing in goldens; airplane mode at a cold start; a cancellation inside and past its deadline; the store erased after sign-out, an ended link and an ended device; push in the emulator with receipts and removal; journeys on the real backend: sign in, link, take a number, near, called; a booking for a child; a consent by code.
Estimated hand-written lines: ~9,500 (above ADR-0032 by the owner's choice, OD-281).

## From A-11b-01
Boards `A11bStart`, `A11bHome`, `A11bFamily`, `A11bSearch`, `A11bDoctor`, `A11bBook`, `A11bAppointments`, `A11bLive`, `A11bNotify`, `A11bInbox`, `A11bSettings`, `A11bSystem`.

## Built
- **Start and family** (`screens/start`, `screens/family`): sign-in by WhatsApp or at reception, the holder's claim by birth year or identity paper, recovery, a new number, the family, the charts on the number with their three tries, consent by code both ways, the restore screen.
- **Finding and booking** (`screens/search`, `screens/doctor`, `screens/book`): search and favourites, the doctor's and the clinic's page, the booking with its held time, the sharing of health answers, and the permission to notify after the first booking.
- **The day** (`screens/home`, `screens/appointments`, `screens/turn`): the home, «مواعيدي», moving, confirming and cancelling (they wait for a connection), the live turn over the channel or every 20 seconds, self check-in by the screen's code.
- **Notifications and settings** (`notices/`, `screens/inbox`, `screens/account`): the app's own words over the server's plain ones, «تأكيد», «إلغاء» and «تراجع» without opening the app, the turn's silent notice, the inbox, devices, the battery guide, the lock's switch, the number, privacy, deletion.
- **A clinic's link** (criterion 14) opens the clinic or the doctor in the app (`app/links.dart`; the host comes from `SHIFA_SITE_URL`). It is offered without a question only once the site serves `assetlinks.json` with the signing key's fingerprint (backlog, OD-285).

## Decisions made while building
- **A notice's tag holds ids only** (`event|appointment|message`) and its number comes from the tag: Android gives back nothing else of a shown notice, and one number for two would let «إلغاء» of one cancel the other. What Android or another app hands over passes only in its own form (`Push.of`).
- **Signing out without a connection** keeps the token apart in the keystore until the server has ended it, so that pushes of the old account stop. The app erases everything else at once.
- **`CachedNotifier.again()`** after a change, `refresh()` otherwise: an answer that was asked for before a change is never the last word.
- **The health answers in the booking** stand behind the lock of «ملفي» when it is on; sharing them or not does not need them open.
- **Uncaught errors** name their kind only in a release: the store's own errors quote what was being written.
- **An older account that is still open on another phone** opens here a day after reception agreed (OD-296). The app keeps what it asked for in the store, goes on with it at each start, and says the hour, or that the other phone used it.
- **The APK's native code is compressed** and unpacked at install: the code reader (ML Kit) took the file for one ABI from 23 to 32.5 MB, over criterion 32. It costs room on the phone. Google's reader from Play services would be smaller, but it downloads its model at the first use, which is at the clinic's door.

## After the merge: a stopped queue may go on (OD-297)
- A leave or closure of the day stops the turns whose time it covers, for as long as it lasts (`queue/turn-hours.ts`). They keep their number and place, and go on when it ends or is taken back. When the shift is over without the doctor, the day is off.
- The phones with the turn open look again at once, and «عاد الدور بعد توقفه» (`turn_back`) is told once: when the leave is taken back, or at its known end.
- The screen is the drawn one. Its words leave out the reason, which a leave holds for the clinic alone. The clinics' site says the same and keeps the patient's right to cancel.
- Migration `20261225101421_a11_turn_back` (expand): one more kind in the check of `app_news`. Rollback: the former check, once no such row waits (an hour at most after its time).

## Differences from the drawings
- The visit's length and the doctors' photos are not shown on the doctor's page: the public answers do not carry them there. Without favourites the search opens on the nearest doctors. Guests see no hearts.
- Papers on the home are a count until A-11b-06. The file tab says that it is not there yet.
- The turn's notice has Android's own progress bar in place of the ten cells. The privacy row names the text's version. The battery guide also has «Oppo». Deleting asks once more before it is sent, and signing out warns of changes that still wait.
- The day an older account waits (OD-296) was not drawn: it uses the components of «تعذّر», and the owner approved it on 2026-12-25.
- A drawn state without data in the API is in the backlog («From slice A-11b-05»).

## Evidence
- **Journeys on the real backend** (`e2e/tests/patient-app-a11b05.spec.ts`): sign in, link and a number until it is called; a booking for a child; a consent by code. They drive the API as the app does; there is no phone in them.
- **The app's own tests:** 842, every screen in light and dark and at 200 % text on a small phone, with 48 dp targets and labels; airplane mode at a cold start, a cancellation inside and past its deadline, the store erased after sign-out, an ended link and an ended device.
- **Reviews:** `critic`, `reviewer` and `security-reviewer` ran once each; every blocking finding is fixed with a test.
- **Not tested here:** push from Google (needs the owner's Firebase project), the Android lock's prompt and the notices on a real phone. They are checks before the first version is handed out.

## Notes for the next session
- Firebase: `--dart-define` of `SHIFA_FIREBASE_APP_ID`, `_API_KEY`, `_SENDER_ID`, `_PROJECT_ID`; without them the app is whole and reads its inbox at each opening.
- Real phones in Aleppo and Azaz are a check before launch, not before the merge (OD-52).
