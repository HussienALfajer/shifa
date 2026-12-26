# A-05-15 UI code 2b: «دوري», «إعدادات الدور» and «الشاشات»

Status: Done (#246, 2026-12-06) · Tier: T1 · Branch: `feat/A-05-15-ui-doctor-and-settings`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) screens «دوري», «إعدادات الدور», «الشاشات»; criteria 10, 29, 43–45 on screen

After A-05-03, A-05-04, A-05-06 and A-05-10; may run beside A-05-12. Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01: sixteen slices, each within the PR budget).

## Goal
Doctors call their own queue from a phone or tablet; the owner sets each doctor's walk-in rule and room, the branch's ticket width and label, and pairs, renames and revokes screens.

## Plan
Contract rows of `A05MyQueue`, `A05QueueSettings` and `A05Screens` checked against the built API first; «دوري» on phone and tablet with every state (connection lost, a press under a minute asked once, I20; screen kept awake, I21); «إعدادات الدور» as a tab beside A-04's settings, with the live example (I18) and the test ticket (I17); «الشاشات» with the three-step add, wrong, expired and locked codes, revoke, and the add page prefilled from the TV's QR (I19).

Tests written first: page tests per state; Playwright: «التالي» from «دوري» shows on the board within 2 s, pairing and revoke end to end with a TV page; axe; screenshots compared with the drawings.
Estimated hand-written lines: ~2,800.

## From A-05-01
Screens `A05MyQueue` (12 states), `A05QueueSettings` (6), `A05Screens` (10); improvements 17–21; spec criteria 43–45; contract sections «دوري», «إعدادات الدور», «الشاشات».

## Stopped at
Built, reviewed and green (2026-12-06, cloud session): web layer, three journeys against the real backend, the reviewer's findings fixed or in the backlog. PR open.

## Contract check (before coding)
Every row of `A05MyQueue`, `A05QueueSettings` and `A05Screens` matches the built API (`packages/contracts/src/queue-calls.ts`, `queue-settings.ts`, `queue-screens.ts`); no API or contract change. Small shape differences from the contract text, used as built: the settings rows carry `pending` (a rule waiting for the next occurrence); a screen names its doctors and rooms as `members[]` / `rooms[]` with names; `deviceKind` is a key (`android_tv`, `fully_kiosk`, `browser`, `other`).

## Built
- `packages/web-shell/src/queue/mine/` («دوري», `/queue/mine`, `?branchId=` optional): `mine-data.ts` (GET /queue/mine under the clinic's queue keys; `mineStore()` draws a press's card into the read), `mine-page.tsx` (every state of the drawing: live, delayed with who recorded it (G15), «التالي» naming its number with «تراجع» (I8), asked once under a minute (I20), «أعِده للانتظار» asked once, recall, raced with reception (G5), nobody waiting («إنهاء الحالي»), no shift now with the next shift, no shift today, ended with counts, connection lost with the buttons off (G13), error), `mine-parts.tsx` (the in-room panel, the next list with marks and expected times, the action bar: sticky at the phone's bottom, under the in-room panel on a tablet), `wake-lock.ts` (I21).
- `useBoard()` takes an optional `CardStore`, so «دوري» reuses the board's writes, refusals, undo Toast and dialogs (delay, back to waiting) without copying them.
- `packages/web-shell/src/queue/setup/`: `settings-page.tsx` («إعدادات الدور», `/settings/queue`), `doctor-row.tsx` (rule, N, the live example (I18), default room or «بلا غرفة» (G17), «يسري من دوره التالي» (G16)), `branch-card.tsx` (width with both real tickets, label with the privacy reason, the test ticket (I17) through the board's print sheet), `order-example.ts`; `screens-page.tsx` («الشاشات», `/settings/screens`, and `/settings/screens/add?code=` from the TV's QR, I19), `add-screen.tsx` (three steps; wrong code with attempts left, expired, locked, G19), `edit-screen.tsx` (rename, what it shows), `screen-form.tsx`, `setup-data.ts` (reads, writes, the branch's zone from GET /branches).
- The scheduling settings frame gains the tabs «إعدادات الدور» and «الشاشات» for `queue.setup.manage` (per branch, with the branch select of a clinic-wide session) and an `actions` slot; the navigation gains «دوري» for a doctor with `queue.call`.
- `@shifa/i18n`: namespaces `myQueue` and `queueSetup`; `common.navMyQueue`, `scheduling.queueTitle`, `scheduling.screensTitle`.
- e2e: `clinic-web-a05-doctor.spec.ts` on a tenth seeded clinic: (1) «التالي» from «دوري» on a phone reaches «الدور اليوم» within 2 s; (2) a walk-in rule saved; (3) a real `/tv` page pairs with its code, then is revoked and returns to pairing.

## Locked test changes (OD-148)
- `packages/web-shell/test/a05d-support.ts`: the fake API gained the answer of GET /branches (the branch with its zone). The settings and screens answers carry no time zone, so the screens read the branch's zone from that existing route; without the answer the test's times («08:55») depended on the machine's zone. No assertion changed.

## Found
- `QueueSettings` and `QueueScreenList` carry no `timeZone` (the contract's rule "every answer drawn on a clock carries the branch's `timeZone`"): the pages read it from GET /branches. Backlog: add `timeZone` to both answers (with A-05-12's note on `Ticket` and `PublicQueueStatus`).
- The test ticket's QR opens `/q/sample`, which answers «انتهت صلاحية الرابط»: enough to prove a printed QR scans (OD-39 gate), and it names no patient.
- The screens list does not refresh by itself (no realtime there); the board's strip is the live view of screen status.

## Evidence
- Page tests: `packages/web-shell` 1059 tests in 111 files pass (before the review fixes); the A-05-15 files `a05d-*` 47 tests (43 locked, 4 review fixes).
- `pnpm verify` (fast, affected; runs e2e for this change) on 83578f4: format, lint-root, scripts-test (591), file-length, pub-get, drift, typecheck+lint+test, e2e (61 passed, 5.2 m, the three A-05-15 journeys included) PASS; instructions FAIL (`e2e/CLAUDE.md` 4190 bytes, fixed). The first run failed journey (3) on axe `heading-order` (the screen cards' h3, now h2) and the i18n check (three messages without an Arabic letter); both fixed.
- After the review fixes: `pnpm verify` PASS on every step but e2e, where the doctor's link answered 409 (the two A-05 worlds drew the same phones in separate workers; the second world now has its own seed); `pnpm --filter @shifa/e2e e2e` on ff3a983's tree: 61 passed (5.7 m). A run sharing the machine with a second e2e run failed A-05-11's board journey (2) on its 2 s wait (backlog).
- Screenshots: the journeys call `look()` (axe clean in light and dark) on `a05-my-queue`, `a05-my-queue-called` (Pixel 7), `a05-queue-settings`, `a05-screens-add`, `a05-screens-list` (1440); compared with `A05MyQueue`, `A05QueueSettings` and `A05Screens` by the owner at acceptance (no `E2E_SHOTS` folder in the cloud session). Differences known from the drawings: a «حفظ» per doctor row and on the ticket card, shown once something changed (the drawing has no save; the contract saves per row); the ticket thumbnails sit under the width radios instead of inside them; «لاحقًا» on step 2 leaves the screen unpaired in the list, from where «ربط بالرمز» resumes.
- Reviewer findings (fresh-context reviewer): B1 (journey 3 red, evidence empty) fixed by the h2 change and the green e2e run. Non-blocking fixed: N1 the under-a-minute question timed at the press; N2 the confirmed press sends the card held now; N3 saving the ticket keeps the doctors' unsaved edits; N4 the lock's wording (locked for this screen for a few minutes); N5 only `screen_offline` reads «غير متصلة»; N6b the add page says when the settings read failed; N6c the add dialog names the branch; N8 `a05d-review-fixes.test.tsx`. To backlog: N6a (the TV's QR on a signed-out phone loses the code), N7 (no `timeZone` in settings and screens), the screens list refresh.
