# A-11b-02 The patient app's shell and components

Status: Done (#343, 2026-12-24) · Tier: T1 (no patient data, no route of ours) · Branch: `feat/A-11b-02-app-shell-and-components` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), criteria 31–34 as far as they need no server, 36, 42, 57 (the old app) · Requirements: PAT-01 to PAT-08 · Decisions: ADR-0012, ADR-0013, ADR-0040, ADR-0065, OD-281, OD-285, OD-286
Needs merged work only; runs beside A-09.

## Goal
An Android app opens in Arabic on a small phone, moves between its five tabs, keeps what it is given in an encrypted store, and holds every component the screens need.

## Plan
**Part 1: the app.** `apps/patient-app` in the pub workspace and Turborepo: layers, Riverpod, go_router, the generated Dart client, errors, connection state, the version check, Android build per ABI, signing outside the repository, CI job with the size and start-time record.
**Part 2: the store.** The encrypted store with its key in the keystore, a part per person and link so each can be erased alone, and the queue of pending writes sent once.
**Part 3: components** in `packages/shifa_ui` from the approved sheet: tab bar, turn, appointment and doctor cards, the whole turn, paper row, person switcher and chips, option, days and times, code cells, notice, status marks, empty state, loading, switch and checkbox, offline strip, avatar, the new glyphs; the three type tokens; the two signature animations with a still picture.

Tests written first: the store read back after a cold start and unreadable without its key; one part erased and the rest intact; a pending write sent once after two reconnects; goldens in RTL at three text sizes, light and dark; 48 dp and TalkBack labels for each component; APK size under 30 MB per ABI.
Estimated hand-written lines: ~8,500 (above ADR-0032 by the owner's choice, OD-281).

## From A-11b-01
Boards `A11bSheetComponents`, `A11bSystem`, the frame of `A11bHome`.

## Decided while building
- **Drawn animations, few packages** ([ADR-0065](../adr/0065-patient-app-built-with-fewer-packages.md), OD-286): no Rive, freezed or riverpod_lint; crash reports wait for the first distributed build.
- **The store** is four small tables: answers, documents and pending writes, each row with its part (the account, a person or one link), and facts about the app itself. The file opens only with SQLCipher and its 32-byte key; erased rows are overwritten and the log is truncated. A lost or wrong key means an empty store, never a crash. An error of the keystore itself wipes nothing until the third start in a row that fails, however often the patient tries again.
- **Pending writes** go one at a time in their order, with one key each, after a short time to undo; a refusal waits until the person has seen it; one that keeps failing holds up only its own part; one whose answer was lost can no longer be taken back, because the clinic may have it; tries go from 30 s to 15 minutes, and at once when the line returns.
- **The gate:** before anything else the app says «حدّث التطبيق», maintenance, or that it did not open. An app too old, or one whose server is away, still shows the stored appointments (criterion 57). The server's last word is kept, so it holds without a connection.
- **A phone too old for the newest app** is told so instead of being sent to an update that it cannot install (`minSdk`, for A-11b-04 to serve).
- **Android:** no backup and no transfer to another phone (the store's key cannot move with it), no clear text, signing from a file outside the repository; the identity `app.shifa.patient` is the owner's to settle before publication (OD-285).
- **The app's words** stay out of the web bundles, and the web's words out of the app: the ARB holds the app's namespace only.

## Evidence
- Criterion 31 (the store's part): `apps/patient-app/test/store/`, `test/pending/`: read back after a cold start, unreadable without its key, one part erased and the rest intact, a write sent once after two reconnects.
- Criterion 32 (size): the CI job `patient app (Android)`; the sizes are in its summary. The start time there is an emulator's; the 2.5 s are measured on a real phone in A-11b-06.
- Criterion 33: goldens in `packages/shifa_ui/test/goldens/`, three text sizes, light and dark; labels and 48 dp in `patient_components_test.dart`.
- Criteria 34, 57 (without a server): `test/app/`, `test/screens/`; the licences page credits the Solar icons. Criterion 36: the five tabs in `test/screens/shell_test.dart`.
- Criterion 42: the clock that closes the file after 5 minutes away is ready and tested; the lock itself and its switch come with the file in A-11b-06.

## Review
- The reviewer's two blocking findings are fixed with tests: undo after a lost answer, and a first start cut short that never opened again. Also fixed: a clock put back, a sign-in page of a network taken for our server, a failing write that held up the others, erasing that waited for the network, the keystore given up by tapping, a lost key that the emulator check could not see, the API client missing from the job's paths.
- The critic compared the screens with the drawings; fixed: red on a passing error, tones and glyphs of maintenance and the old phone, tab words that touched at twice the text size, glyphs that did not grow with the text, the turn before the first call, the bell on the tabs drawn with it, the licences list.
- Kept as drawn: «افتح المحفوظ على هاتفي» and «افتح مواعيدي المحفوظة» name the same page. A-11b-05 says in the offline band since when what it shows was kept.

## Stopped at
Everything in the plan is built.

## Notes for the next session
- A-11b-04 has the names that this app already sends and reads, in its own notes.
- A-11b-05 registers its handlers in `pendingHandlersProvider`, writes `SavedAppointment`, and replaces the «not there yet» pages of its tabs.
- Before the first build that is handed out: the owner's signing key, OD-285, and crash reports with a scrubber.
