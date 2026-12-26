# A-05-09 Offline commands: one endpoint, replay, remaps and conflicts

Status: Done (#242, 2026-12-04; refined and approved by the owner 2026-12-04) · Tier: T0 (offline sync, patient data, audit, migration) · Branch: `feat/A-05-09-offline-commands-and-sync`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 22 (server side), 23–25, 27, 30 (offline batch), 41 and 42 (server side) · Requirements: SCH-31 to SCH-34 · Decisions: ADR-0031, ADR-0032, OD-170 · Contract: [screen contract](../specs/scheduling/A-05-screen-contract.md) rows "Sync", "After sync", the **offline command table**, "«مراجع بدون موعد» Offline"

After [A-05-08](A-05-08-change-counter-and-offline-pull.md) (merged, #239); the server half of offline reception on the spike S1 command handler's model ([result](../spikes/s1-offline-sync.md)). The device half (IndexedDB, outbox, banner) is A-05-13 and «بعد المزامنة» is A-05-16. Refined (2026-12-04) against the code A-05-02 to A-05-08 built: one slice in **two parts, each ending at a green, committed checkpoint** (ADR-0032). The second-session critique of A-05's T0 plans was waived by the owner (roadmap, A-05); the security reviewer reads the device binding, the stored results and the patient registration path with care.

## Goal
A reception device uploads its offline changes in order to `POST /offline/commands`; each is applied by the same code as online in its own transaction, answered with its real ticket number, file number and public token (remaps) or a conflict, stored so a repeat answers the same result, never dropped.

## What already exists (reused, not rebuilt)
- **`commandId` on every queue write** (`queue_command`, `claimCommand()` in `queue-store.ts`): a repeat of the same move answers the state now; another move under the id 409 `command_id_taken`. Device binding: `sessionDevice()` and 403 `device_mismatch` in `openCommand()` (`command.ts`) and `openQueue()` (`queue-command.ts`). `deviceTime` is kept per move (history shows it when it differs by more than a minute).
- **Chart registration inside a transaction**: `walkInChart()` / `registerChart()` (`patients/register.ts`) with the keyed replay hash (A-05-08, criterion 28); the duplicate query (`patients/duplicates.ts`).
- **Provisional tokens**: `registerProvisionalToken()` (`tickets.ts`, A-05-07) adds a `provisional` row for a token of the offline format; the public read already answers `not_synced` until then and `provisionalOrigin` after.
- **What is missing**: each service opens its own transaction (`this.tenants.run(...)`), so a command's move and its stored result cannot commit together; no result is stored (a replay answers the state now, not the remaps the first answer gave); no batch route.

## Plan
Code lives in `apps/api/src/modules/queue/` (`offline-commands.controller.ts`, `offline-commands.service.ts`, `offline-apply.ts` (one handler per type), `offline-result-store.ts`).

### Part 1: the endpoint, stored results and the queue commands (checkpoint 1, ~2,300 lines)
1. **Contracts** (`packages/contracts/src/offline-commands.ts`)
   - `POST /offline/commands` → `OfflineCommandsRequest { deviceId, commands[] }`, 1–200 commands (more: 413 `batch_too_large`; the client sends chunks of 50). `OfflineCommand { commandId (uuid), type, payload, deviceTime }`, a discriminated union on `type` with the contract table's payloads: `register_patient`, `add_walk_in`, `arrive`, `no_show`, `undo_no_show`, `next`, `recall`, `call`, `back_to_waiting`, `reopen`, `emergency`, `move`, `delay`, `clear_delay`, `room`. (`undo_no_show` is criterion 22's "no-show and its undo": the contract table names it under `arrive`; added as its own type so the device's intent is explicit.)
   - `OfflineCommandsResult { serverTime, results[] }` in request order: `commandId`, `outcome` (`applied`, `replayed`, `conflict`, `rejected`), `remaps` (`ticketNumber`, `fileNumber`, `publicToken`: each `{ from, to }` or absent), `conflict` (`code`, `detail`: `byName`, `at`, `deviceLabel`), `notice` (`code`; an applied command the reception must see, e.g. `auto_no_show_undone`), `duplicateOf[]` (patient ids), `rejected` (`code`: `validation_failed`, `forbidden`, `depends_on_failed`, `too_old`). Keys only; Arabic labels from i18n.
   - The conflict codes of the table: `cancelled_online`, `not_today`, `invalid_transition`, `already_called`, `nobody_waiting`, `occurrence_not_live`, `stale`, `no_shift_now`.
2. **Database** (expand only; `/db-migration`, `/rls-policy`)
   - `offline_command` (`tenant_id`, `id` = the command id, `device_id`, `user_id`, `type`, `outcome`, `result` jsonb (the answer above without names: member ids, resolved to names when answered), `device_time`, `received_at`): FORCE RLS on `current_tenant_id()`, privileges `SELECT/INSERT/DELETE` (append-only), classification `operational` (ids and numbers only), isolation case direct and pooled. Rows older than 7 days are deleted on write (no job).
3. **API**
   - **Cores in the transaction.** Each queue service gains a core taking `(tx, who, body, …)` that its online method wraps in `tenants.run()`; behaviour and tests of the online routes unchanged. Done for moves (arrive, no-show and undo), calls (next, recall, call, back to waiting, reopen), order (emergency, move), the delay and the room.
   - **The route** (`/add-endpoint`): `@RequirePermission('queue.offline')`, refused in a support session, route matrix row, contract test. The body's `deviceId` must be the session's device (403 `device_mismatch` for the whole batch, nothing applied).
   - **Per command, in upload order, one transaction under `withTenant()`**: lock the device's `member_device` row (two posts of one device run one after the other); a stored `offline_command` row → its result as `replayed`; else open a savepoint, run the core with the command's id as `commandId` and its `deviceTime`; an `ApiError` 409 of the table → roll back to the savepoint and store `conflict` with its detail (who and when from the call, move or cancellation that won); 400/403/404 → `rejected`; anything else → the batch stops there with 500 and the rest is retried by the client with the same ids. The result row is inserted in the same transaction as the move.
   - **A command id met online first** (the device sent it online, lost the answer, then queued it): `claimCommand` says `replay` and no `offline_command` row exists → answered `replayed` from the state now, remaps worked out from the payload's provisional values.
   - **The command's own permission** is checked by its core (`queue.manage`, `queue.call`, `patients.manage` for a chart): missing → `rejected` `forbidden`.
   - **`next` offline** (decision for the owner, below): the payload names the patient the device called (`appointmentId`) and the one it finished (`doneAppointmentId`); applied when that patient is still waiting (the core's call-a-patient path with the done step of «التالي»), else conflict `already_called` with the call that won, nothing called.
   - **Audit**: each applied command writes the rows its online twin writes (same actor, device and device time); one `queue.offline_synced` row per request (device, count, applied, replayed, conflicts, rejected, remaps count; no names, numbers or ids of patients).

Tests written first (part 1): `offline-commands.test.ts` (each queue type applied through the endpoint equals its online twin's state and history; replay of one command and of a whole batch answers the same results; a conflict replayed stays the same conflict; 413 over 200; 403 `device_mismatch`, nothing applied; a command id used online then sent offline answers `replayed`; support session refused; a role without `queue.offline` 403; route matrix incl. doctor and accountant); `offline-concurrency.test.ts` (two concurrent posts of the same batch: every command applied once, both answers equal; two devices sending «التالي» for one doctor's same patient: one applied, the other `already_called` naming the first device); each conflict kind of the queue types (`invalid_transition`, `nobody_waiting`, `occurrence_not_live`, `stale` for a move whose neighbour left, `cancelled_online`); the audit row (counts only, parsed for names, phones and file numbers); isolation case for `offline_command`.

### Part 2: registration, walk-ins, arrivals, remaps and the day (checkpoint 2, ~2,350 lines)
4. **`register_patient`**: quick fields with the chart's client id and `provisionalFileNumber`; through `registerChart()` in the command's transaction; the file number from the clinic's counter in upload order → remap `fileNumber` when it differs. The keyed replay hash keeps a repeat idempotent. After the chart is created, A-03's duplicate query runs on it: probable duplicates (by A-03's rules, only charts the member may see named by id) → `duplicateOf[]` and the flag of the owner's choice (below). A probable duplicate never refuses the command (the patient is in the clinic now).
5. **`add_walk_in`**: as `POST /queue/walk-ins` with `patientRef` (a chart id, or the command id of a `register_patient` earlier in the outbox: resolved from its stored result; if that command was rejected → `rejected` `depends_on_failed`), `provisionalTicketNumber`, `provisionalToken`; the server's next number → remap `ticketNumber`; the provisional token registered with `registerProvisionalToken()` and the server token returned → remap `publicToken` (both keep working until the day ends, so a printed «مؤقت» ticket still opens its page). The walk-in core gains its in-transaction form as the queue cores did.
6. **`arrive`**: `appointmentId`, `provisionalTicketNumber`, `provisionalToken`; remaps as the walk-in. An appointment cancelled online → conflict `cancelled_online` (with who and when); a no-show set by the system meanwhile → undone and arrived, `applied` with notice `auto_no_show_undone` (spec edge case); a manual no-show → conflict `invalid_transition`.
7. **The day of a command** (spec edge case "after midnight"): checks of today, the arrival window and a live shift use the command's `deviceTime`, bounded: a device time later than the server's is taken as the server's (clock ahead), one older than 36 hours (the changes' retention, A-05-08) is `rejected` `too_old` (changed 2026-12-26, audit SCH-02: `queue/offline-age.ts`; a chart and money are taken up to `maxAgeDays`, a queue change past 36 hours is the conflict `not_today`, and the device's time is corrected with `sentAt`). Order and numbers come from the server in upload order, never from device times. An occurrence of yesterday keeps its own counter and history; its card is answered as it is now.
8. **Scenarios**: the S1 server scenarios as API tests against this endpoint: two devices, two simulated hours offline (40 walk-ins and arrivals, interleaved «التالي»), uploaded in both orders: no command lost or applied twice, numbers without duplicates or gaps per occurrence, every remap returned to the device that made it, conflicts listed. The browser suite on the real module is A-05-13.

Tests written first (part 2): `offline-registration.test.ts` (chart created with the server's file number and the remap; replay idempotent; a duplicate by phone and by name listed in `duplicateOf` and flagged; a duplicate the member cannot see named by id only; walk-in on a registered chart through `patientRef`; `depends_on_failed`); `offline-arrival.test.ts` (ticket remaps in upload order across two devices; the provisional token and the server token both read on the public route; `cancelled_online` with its detail; the system no-show undone with its notice; `no_shift_now` for a walk-in whose shift ended); `offline-day.test.ts` (an arrival made at 23:50 and synced at 00:20 applies to yesterday's occurrence; a device clock 2 h ahead; `too_old`); `offline-scenarios.test.ts` (the two-hour run above); contract tests and the Dart client regenerated.

### At every checkpoint
`pnpm verify` green and a commit; `Stopped at` updated. At the end: `pnpm verify:full` (migration, isolation suite), the `reviewer` and `security-reviewer` agents on the whole diff, blocking findings fixed.

Estimated hand-written lines: ~4,650 (part 1 ~2,300: contracts ~350, table, policies and isolation ~250, cores extracted ~400, endpoint, replay, conflicts and audit ~500, tests ~800; part 2 ~2,350: registration and duplicates ~350, walk-in and arrival with remaps ~400, the day rule ~150, tests and scenarios ~1,450). Unchanged from the A-05-01 re-estimate.

## Decisions made in this refinement (technical; for the reviewers)
- **A stored result per command**, not the online "answer the state now": the device must get back the remaps its first answer gave (the first answer may have been lost on a bad link), and a conflict must stay a conflict on replay.
- **One transaction per command, savepoint around the move**: a conflict is stored without the half-made move; a crash between commands loses nothing (the client retries the same ids).
- **The device row is the lock**: two tabs or a retry racing the first upload apply each command once and answer equally.
- **Cores, not HTTP calls**: the offline route calls the same in-transaction code as the online routes (one service for online and offline, contract rule), so the move and its result commit together.
- **Both tokens of an arrival keep working** for the day: the printed «مؤقت» QR opens the page; reprint gives the server token.
- **Device time decides the day only**, bounded by the server's clock and the ages of `OFFLINE_COMMAND_RULES`; it never orders commands.

## Owner's answers (2026-12-04)
- Plan approved as one slice in two parts with checkpoints; the technical decisions above kept.
- **Offline «التالي»** (OD-176): the command names the patient the device called (`appointmentId`) and the one it finished (`doneAppointmentId`); applied only while that patient is still waiting, else conflict `already_called` with the call that won, and nobody else is called.
- **Duplicates flagged at sync** (OD-179): a stored flag `patient_duplicate_flag` (`tenant_id`, the new chart, the candidate, the command id, created at; FORCE RLS, isolation case; ~60 lines in part 2) and an audit row `patient.duplicate_flagged` (ids only); the owner's list of flags is drawn and built with A-03's merge work (backlog item added).

## From A-05-01
Rows: `POST /offline/commands` and the command table of the contract (types, payloads, online twins, remaps of ticket number, file number and public token, conflict codes; G9), duplicates flagged for the owner at sync (`duplicateOf`), 403 `device_mismatch`, 413 `batch_too_large`. Criteria 41, 42 (server side).
Names: the endpoint is `POST /offline/commands` (not `/reception/commands`); the command types include `reopen`. The contract wins where an earlier plan differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~4,600 + duplicate flags ~60 = **~4,650**, over the budget: two parts with checkpoints.

## Changes to the contract this plan makes (told to the owner)
- `next` and `call` payloads name the patient (`appointmentId`, and `doneAppointmentId` for `next`); the row said "`queueId` or `appointmentId`".
- `undo_no_show` is its own type; results gain `notice` (applied but worth showing) and `rejected.code`.

## Stopped at
Done: both parts built and tested, reviews run and their blocking finding fixed; PR opened.

## Locked test changes
- `offline-commands.test.ts`, `offline-concurrency.test.ts` (lint only, OD-148): a non-null assertion replaced by a checked destructuring and two unneeded `as never` casts removed (`@typescript-eslint` rules); no assertion changed.

## Built differently from the plan (for the reviewers)
- **The payload is one flat object in the contract** (`OfflineCommandPayload`, every field optional) checked against the type's own schema by a refinement: the Dart generator cannot read a `oneOf`. A malformed payload failed the whole upload with 400 `validation_failed` until 2026-12-26; it is now `rejected` `validation_failed` alone, stored like any result (audit PAT-02); a 400 from a core (a semantic refusal) is still a per-command `rejected` `validation_failed`.
- **Codes added**: rejected `not_found` (a patient or appointment the core does not find) and `command_id_taken` (an id another member or device used); conflicts `outside_arrival_window`, `nobody_in_room`, `recall_too_soon` (the cores' own 409s).
- **Offline `call` carries no `expectVersion`**; offline `move` is re-applied against the server's order, and a move `after` a patient no longer in the order is `stale`.
- **The route checks `queue.offline`; each command's own key** (`queue.manage`, `queue.call`, `patients.manage`) is checked by its core.
- **Duplicate flags survive a merge** as history (`keepFlags` merge step, nothing moved); `duplicateOf` names only charts the member may see, a hidden candidate is flagged only.
- **Order of work**: the implementation was written in the same session before its tests were run (part 1 and part 2 alike), so no test was seen failing first; the tests were locked once green, before each checkpoint. Part 2's handlers landed in checkpoint 1's commit, their tests in checkpoint 2's.
- **Offline «التالي» checks the room** (review B1): besides the named patient still waiting, the room must still hold `doneAppointmentId` (the patient the device finished); otherwise conflict `already_called` with the call that put someone else there, or `stale` when the room emptied, and nobody is finished or called (`call-named.ts`, `offline-next.test.ts`).
- **The scenarios**: two doctors, each with two devices, 40 tickets (20 arrivals, 20 walk-ins on charts registered offline), «التالي» from one device, chunks of 50, both upload orders and a repeat of both. Conflicts from both devices' calls are a backlog item (review N6).

## Review
- `reviewer` and `security-reviewer` (2026-12-04, on the whole diff): one blocking finding, raised by both: offline «التالي» ignored `doneAppointmentId` and could finish a patient called online since. Fixed (`call-named.ts`), with `offline-next.test.ts`.
- Fixed as well: the upload audit row counted a replayed conflict twice (each command now counted once); a conflict's who-and-when for `next` no longer reads the history of a named appointment outside the member's reach; an `undo_no_show` an online write kept first answers `replayed` instead of a conflict; `storedResults` removed (unused).
- Non-blocking, in `docs/backlog.md` ("From A-05-09 review"): the arrival's status read before the lock, offline recall's 10 s gap, part-way failures without a summary row, the scenario test's single caller, `call`'s `already_called`, device time reaching yesterday's queue, ticket tokens in stored results.

## Evidence
- `pnpm verify:full` (2026-12-04, final tree before the docs commit): format, instructions, lint-root, scripts-test, file-length, pub-get, drift (migrations, openapi, api-client-ts, api-client-dart, i18n, tokens: clean), typecheck+lint+test (the API and db suites, isolation and privileges included), build, boot, ui-browser, ui-storybook, ui-storybook-build, ui-screenshots: PASS. e2e: 53 passed, 1 failed, 1 did not run (`clinic-web-a05-board` (2): a live card update missed its 2 s wait under the full run's load); the e2e suite re-run on its own: 55 passed.
- Checkpoint 1 `pnpm verify`: everything green but `merge-steps.test.ts` (the chart foreign-key list lacked the two flag keys); fixed, the file re-run green, committed.
- The seven offline test files: 25 + 7 tests green after the review fixes (`vitest run test/offline/…`).
- Reviewer and security reviewer: see "Review" above.
