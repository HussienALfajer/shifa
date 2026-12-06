# A-05-16 UI code 3b: tickets «مؤقت», the day list and «بعد المزامنة»

Status: Planned (refined and approved by the owner 2026-12-06) · Tier: T0 (offline sync, patient data on a device, an API contract change) · Branch: `feat/A-05-16-ui-after-sync`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 15 («مؤقت»), 16 (a provisional token not yet synced), 18 (tier 1 offline), 22 (print tickets and the day list offline), 23 (sign-out warning), 24, 25, 40, 41 (I10's A4 list), 42 · Requirements: SCH-30, SCH-34 · Decisions: ADR-0031, ADR-0047, OD-37, OD-39, OD-170, OD-179, OD-182, OD-183 · Contract: [screen contract](../specs/scheduling/A-05-screen-contract.md) rows "Sync", "After sync (`results`, `clean`)", "Sign-out with pending changes (`signOut`)", "«مراجع بدون موعد» Offline" (the ticket «مؤقت»), "Print the doctor's list" (the offline A4 list), "Reprint a ticket", "Tier 1"

After [A-05-12](A-05-12-ui-tickets-screens-doctor-settings.md) (merged, #238) and [A-05-13](A-05-13-ui-offline-reception.md) (merged, #247). Last slice of A-05. Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01). Refined (2026-12-06) against the code A-05-09, A-05-12 and A-05-13 built: one slice in two parts with **one checkpoint**, at the end (as A-05-13; ~2,750 lines fit the ADR-0032 budget). The second-session critique of A-05's T0 plans was waived by the owner (roadmap, A-05); the security reviewer reads the store's deletion at sign-out, the results kept on the device and the contract change with care.

## Goal
Offline tickets print «مؤقت», the A4 day list prints from the device, the tier-1 screen keeps running offline with the branch's label rule, and after sync reception sees every remap, conflict, refusal and probable duplicate, reprints changed tickets (one by one or all), and marks each row «تمّت المراجعة»; sign-out with unsent changes warns first and then deletes the store; an upload the server refuses stops and says so.

## What already exists (reused, not rebuilt)
- **The device half** (A-05-13, `packages/web-shell/src/offline/`): the store with `results` (each command with its server result, in the order made: `resultsOf()`) and `provisional` (minted numbers and tokens), `local-day.ts` (the offline day as `QueueToday`), the provider (`status`: `online`, `offline`, `syncing`, `synced`, `expired`, `mismatch`), the banner (offline, syncing, «متصل», expired, mismatch), the page «العمل دون اتصال» (`/queue/offline`), `closeForSignOut()` (deletes an empty store, keeps one with pending commands), `closeStoresOf()`.
- **Printing** (A-05-11, A-05-12): `PrintSheet` (`list` and `ticket`), `TicketView`, `@shifa/ui` Ticket with variants `normal`, `provisional` («مؤقت» in reverse) and `copy` («نسخة»), `ticketPrintCss`; `QueueTicket.provisional` is set by the device.
- **Tier 1** (A-05-12, A-05-13): `LocalScreenHost` on the board already draws from the local day when offline (`board-page.tsx`), over `BroadcastChannel`; the window needs no network.
- **The server half** (A-05-07, A-05-09): a provisional token synced is recorded for its day, so a printed «مؤقت» QR keeps opening the page; only a **number remap** makes a printed ticket wrong. `GET /queue/entries/:appointmentId/ticket` reprints with `copy: true`.
- **What is missing**: nothing reads `results`; the «مؤقت» ticket is never printed (the print buttons are hidden offline); «طباعة قائمة اليوم» is hidden; sign-out with pending changes keeps the store silently; a refused upload retries for ever (backlog A-05-13 N1); the tier-1 column ignores the branch's label setting (backlog A-05-12).

## Contract check (done in this refinement; a mismatch is fixed in the API)
- **A walk-in made offline cannot be reprinted after sync**: `OfflineCommandResult` names no created ids, and the reprint route needs the server's `appointmentId` (a walk-in's appointment is created by the server). A chart registered offline has the same gap (the after-sync row cannot open the chart, nor the probable duplicates beside it). **Fix (additive)**: `OfflineCommandResult.created` `{ appointmentId?, patientId? }` (present for `add_walk_in` and `register_patient` when `applied` or `replayed`; null otherwise). Contract row "Sync" gains the field; contract test per type; response fixture; drift regenerated.
- Every other row checks against the built API: remaps (`ticketNumber`, `fileNumber`, `publicToken`), `conflict` (`code`, `detail`: `byName`, `at`, `deviceLabel`), `rejected` (`code`), `notice`, `duplicateOf[]`; the snapshot carries the branch's ticket width and label setting (`settings.branch`); the clinic and branch names come from the session, as the board's tier-1 place already does; the ticket's URL is the clinic web's own origin with `/q/<token>` (A-05-12's public page).

## Plan
Code stays in `packages/web-shell/src/offline/` and `queue/` (as A-05-13); the API change in `packages/contracts` and `apps/api/src/modules/queue/offline-*`.

### Part 1: the contract, the ticket «مؤقت» and the day list (~1,250 lines)
1. **`created` in the result** (above; ~120 lines with its tests). Serialised: the only schema or contract change of the slice, made first.
2. **The ticket «مؤقت»** (criteria 15, 40, 41; contract row "«مراجع بدون موعد» Offline"): `offline/ticket.ts` builds a `QueueTicket` from the store: clinic and branch names, the label by the branch setting (doctor's name, or the room label with the doctor), the minted «م17», `ahead` and the expected time from the local day, `printedAt` the device time, `width` from the branch setting, `url` `/q/<provisional token>`, `provisional: true`. Printed from the walk-in drawer's «حفظ وطباعة» offline (`walk-in/foot.tsx`, `saved.tsx`), from the ticket dialog after an offline «حضر» (a slot arrival mints its number and token, A-05-13), and reprinted offline from the card (variant `provisional`, with «نسخة» when printed a second time). The print buttons A-05-13 hid offline come back.
3. **The A4 day list offline** (criterion 22, SCH-30; I10): «طباعة قائمة اليوم» in the offline banner and on «العمل دون اتصال» prints every doctor's list of the branch's day from the local day (`PrintSheet` `kind: 'day'`: one A-05-11 `ListSheet` per card, a page break between doctors, numbers «م17» as shown, the line «طُبعت دون اتصال · 10:42 · قد تتغيّر الأرقام بعد المزامنة»). The doctor's list from the card menu prints from the local day too when offline (it said «يحتاج اتصالًا» in A-05-13).
4. **Tier 1 with the label rule** (criterion 18; backlog A-05-12): `screenFromToday()` takes the branch's label setting (from `GET /queue/today` online, the snapshot's settings offline), so the column shows the room label or the doctor's name as the branch chose. `callId` on `lastCall` stays in the backlog (two calls of one number in one millisecond).

Tests written first (part 1): `apps/api/test/offline/offline-created.test.ts` (each type's `created`; null for a conflict and a rejection; the same on a replay); `a05s-ticket.test.ts` (the ticket from the store: label by setting, «م17», ahead and expected time, the token's URL, width 58 and 80); `a05s-print.test.tsx` (walk-in saved offline prints «مؤقت»; offline arrival prints; a second print is «نسخة»; the day list: a sheet per doctor with its line); golden image of the «مؤقت» ticket at 58 and 80 mm in `packages/ui`'s screenshots (the component's variant, now with real data); `a05s-local-screen.test.tsx` (the label rule online and offline).

### Part 2: «بعد المزامنة», sign-out and a refused upload (~1,500 lines)
5. **«بعد المزامنة»** (`A05Sync` `results`, `clean`; criteria 24, 25, 42; I14, I16): a section on «العمل دون اتصال» (the same route; the banner's «متصل» line links to it with «3 للمراجعة» while rows remain). Rows from `resultsOf()` not yet reviewed, in the order made, grouped as drawn:
   - **Numbers changed**: «مؤقت 17 ← 19» with «إعادة طباعة» (the API's reprint by `appointmentId`: the arrival's from its payload, the walk-in's from `created`), and «إعادة طباعة التذاكر المتغيّرة» printing every changed ticket in one print job (`PrintSheet` `kind: 'tickets'`, one roll segment each). 409 `not_waiting` → «لم يعد في الانتظار» on that row, the others still print. A file remap «ملف م-0012 ← 10958» with «فتح الملف» (`created.patientId`).
   - **Conflicts** in plain words per `OfflineConflictCode`, with the device time and the server time and who («ألغاه سامر من الهاتف 10:41 · سجّلتَ الحضور 10:44»): `cancelled_online` on an arrival offers «مراجع بدون موعد» (the drawer opened with that chart and doctor); `already_called` offers nothing (G9); the rest name what happened.
   - **Refused** (`rejected` per `OfflineRejectedCode`: `depends_on_failed` names the command it followed, `server_error` asks to tell the support, `command_id_taken` says the change may have been saved before).
   - **Probable duplicates** (criterion 25): «ملف م-0012 ← 10958 قد يكون مكرّرًا» with «فتح الملف» for the new chart and each of `duplicateOf` (A-03's chart page, the audited read; the merge is the owner's in A-03); no action but «تمّت المراجعة».
   - **Notices** (`auto_no_show_undone`): one line each.
   - «تمّت المراجعة» per row (a `reviewedAt` on the stored result) and «تمّت مراجعة الكل»; with no row left, `clean` «لا شيء للمراجعة». Rows stay until reviewed or the store's next branch day (A-05-13 M2: a new day clears them; today only, by the spec's data rule).
6. **Sign-out with pending changes** (`A05Sync` `signOut`; criterion 23): every sign-out the person chooses (the user menu, the idle dialog's «تسجيل الخروج», a page's sign-out) asks first when the person's stores hold pending commands: AlertDialog «7 تغييرات لم تُرسل بعد» as drawn, with «إرسال ثم الخروج» when online (sync, then sign out if the outbox emptied), «البقاء» and «الخروج وحذفها» (danger). Confirmed, `closeForSignOut()` deletes the store with its outbox. A sign-out the person did not choose (the idle and 12-hour limits, a 401) still keeps a store with pending commands (criterion 23: a 401 keeps the queue; nothing is lost without being asked).
7. **A refused upload** (backlog A-05-13 N1, security review M2; owner's answer below): a chunk answered 4xx other than 401, 403 `device_mismatch` and 413 stops the upload, `status: 'refused'` with the code; no retry until the person acts. The banner says «رفض الخادم التغييرات غير المرسلة» with «التفاصيل»; «العمل دون اتصال» lists them with «إعادة المحاولة» and «حذفها من الجهاز» behind an AlertDialog (owner 2026-12-06, OD-183).
8. **A device asked again** (backlog A-05-13 N5): on `device_mismatch` the store stays readable and its outbox is sent once a device is bound again; a command whose earlier answer was lost answers `command_id_taken`, shown in «بعد المزامنة» as «ربما حُفظ من قبل» (part 2, item 5).

Tests written first (part 2): `a05s-after-sync.test.tsx` (happy-dom, a store filled with results of every kind: each group's words, device and server times, reprint one with the right id, reprint all in one job with a `not_waiting` row left out, «مراجع بدون موعد» opening the drawer with the chart, `already_called` with no action, duplicates linking each chart, «تمّت المراجعة» and «تمّت مراجعة الكل», `clean`); `a05s-sign-out.test.tsx` (no dialog with nothing pending; the dialog with the count; «البقاء» keeps everything; «الخروج وحذفها» deletes the store; «إرسال ثم الخروج» signs out only after the outbox emptied; the idle limit and a 401 keep the store); `a05s-refused.test.ts` (a 400 chunk and a 403 `forbidden` stop without retrying; «إعادة المحاولة» sends once; delete empties the outbox); `a05s-mismatch.test.ts` (the outbox kept and sent after the device is bound again). Playwright `e2e/tests/clinic-web-a05-after-sync.spec.ts` against the real backend: an offline walk-in printed «مؤقت», two devices minting the same number, sync, the remap listed and reprinted (the print page's ticket number and «نسخة» read); an arrival made offline on an appointment cancelled online, listed as a conflict with «مراجع بدون موعد»; a chart registered offline with a probable duplicate; the A4 day list offline; sign-out with pending changes (the store gone from IndexedDB after «الخروج وحذفها»); the tier-1 window following the board offline. Axe and screenshots against the drawings (`A05Sync` `results`, `clean`, `signOut`; the ticket «مؤقت»), light and dark.

### The checkpoint
One, at the end: `pnpm verify` green and a commit; `Stopped at` updated before any long pause. Then `pnpm verify:full` (the API change, e2e with Docker), the `reviewer` and `security-reviewer` agents on the whole diff, blocking findings fixed.

Estimated hand-written lines: ~2,750 (part 1 ~1,250: `created` with its tests ~120, the ticket from the store and its print paths ~300, the A4 day list ~150, tier-1 label rule ~40, tests ~640; part 2 ~1,500: «بعد المزامنة» ~500, sign-out ~150, refused upload ~150, device again ~60, tests and the journey ~640). Up from ~2,500: the `created` contract fix and the two A-05-13 review items (N1, N5) left for this slice.

## Decisions made in this refinement (technical; for the reviewers)
- **Only a number remap makes a ticket «changed»**: A-05-09 records the provisional token for its day, so a printed QR keeps working; a token remap alone needs no reprint.
- **The reprint after a remap is the API's** (`copy: true`, «نسخة» with the time): the server's number, the same token as the online ticket; never built on the device once synced.
- **«بعد المزامنة» lives on «العمل دون اتصال»**, not a new route: the drawing's states are sections of one page, and the banner already links there.
- **A sign-out the person did not choose keeps pending commands**, as A-05-13 built for a 401: only a sign-out the person confirmed deletes unsent changes.
- **The results stay on the device until reviewed or the next branch day**: the spec's data rule (today only) wins over an unreviewed row; the server's audit row of the batch keeps the counts.
- **`callId` stays in the backlog**: a collision needs the same number called twice in one millisecond; adding it changes `QueueCard` for no visible gain now.

## Owner's answers (2026-12-06)
- Plan approved as one slice with **one checkpoint** (at the end), the technical decisions above kept.
- **A refused upload** (OD-183): stop retrying; show the changes with «إعادة المحاولة» and «حذفها من الجهاز» behind a confirmation.

## From A-05-01
`A05Sync` `results`, `clean`, `signOut`, `expired` (built in A-05-13); the ticket «مؤقت» and «نسخة»; improvements 10 (the A4 list), 14, 16; spec criterion 42; contract rows of the after-sync lists.

## Pilot gate (spec)
The owner's 2-hour manual run on two devices (OD-37 checklist; with the browser restart offline, OD-182) and a real-printer run of both widths (OD-39) before the first pilot.

## Stopped at
Built (2026-12-06): both parts at the one checkpoint (commit `feat(A-05-16)`), `pnpm verify` green; the e2e journey `e2e/tests/clinic-web-a05-after-sync.spec.ts` (twelfth seeded clinic), the reviewers and `verify:full` follow before the PR.

## Deviations from the plan (reported to the owner)
- **`QueueToday.ticketLabel` added (contract change not in the plan).** `GET /queue/today` did not carry the branch's label rule, so the tier-1 window could follow it only offline. Additive field, read with `ticketSettings()` in the same transaction; contract row "Tier 1" updated; test `apps/api/test/queue/today-label.test.ts`.
- **A second print of a provisional ticket reads «مؤقت», not «نسخة».** `@shifa/ui` Ticket takes one variant; the data carries `copy: true`. Showing both marks needs a drawn and approved sheet change (backlog).
- **Golden images of «مؤقت» at 58 and 80 mm** stay in the backlog (from A-05-12): the component's variant is unchanged; the journey's screenshots show it with real data.
- **Test files**: `a05s-print`, `a05s-after-sync`, `a05s-sign-out`, `a05s-refused` and `a05s-mismatch` are `.tsx` (they render the shell); `a05o-offline-board.test.tsx` "says what needs the network" now expects the doctor's list printed from the device (criterion 22 of this slice replaces A-05-13's toast).
- **«إرسال ثم الخروج»** is offered only while the browser reports a connection; it uploads each of the person's stores with that clinic's kept device and signs out only when nothing is left («لم تُرسل كلها…» otherwise).

## Locked test changes
- `a05s-ticket.test.ts`: the outbox entry's `view.number` typed as the label `م17` (a string; type check only).
- `a05s-after-sync.test.tsx`: the router search read as `search['walkIn']` (TS index-signature access; type check only).

## Evidence
- `verify` (full): —
- Scenario suite: —
- Reviewer and security reviewer findings: —
