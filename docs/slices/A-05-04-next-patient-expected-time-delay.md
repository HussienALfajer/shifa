# A-05-04 Next patient, calls, expected time and delay

Status: Done (#232, 2026-12-02) · Tier: T0 · Branch: `feat/A-05-04-next-patient-expected-time-delay` (built on `claude/dreamy-turing-75l59p`)
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 2 (room moves), 9–12, 30 (call, done, delay) · Requirements: SCH-22, SCH-24, SCH-25 (recorded and shown) · Decisions: OD-169, OD-173

After [A-05-03](A-05-03-order-walk-ins-and-settings.md) (serialised schema).

## Goal
«التالي» finishes the doctor's current patient and calls the first waiting one in one transaction, from reception or from the doctor's «دوري»; recall, call a specific patient, «أعِده للانتظار» and «تراجع» work; each waiting patient has an expected time from the doctor's real pace plus the recorded delay.

## Plan
1. **Contracts** — `POST /queue/doctors/:id/next` (occurrence, expected current entry for safety), `/recall`, `POST /queue/entries/:id/call`, `/back-to-waiting`, `/reopen`; `CallEvent` (number, room label or doctor, at); `POST /queue/delays` (occurrence, minutes 5–180 or `started`, reason key); `GET /queue/mine` («دوري»: own current occurrence); `expectedAt` on each waiting entry; `doctorRoomToday` set from the board.
2. **Database** (expand only) — `queue_call` (tenant, occurrence, entry, number, room, at, by, device, kind `call | recall`), `queue_delay` (tenant, occurrence, minutes or started, reason, by, at), `queue_doctor_room` (tenant, doctor, branch, date, room): FORCE RLS, isolation cases.
3. **API** — next in one transaction under a per-occurrence lock: done, first in order to in room, call event; two presses call one patient, the second answers the state; room = appointment's, else the doctor's room today, else the doctor's default room in the branch (A-05-03's `queue_setting.default_room_id`, `room.source: default`), else none; `expectedTimes()` pure (average room time of the last 20 done visits in 30 days, fallback the type's duration, plus the delay), never stored; permission `queue.call` (doctor own); audit `queue.called`, `queue.done`, `queue.delay`.

Tests written first: concurrency — 20 parallel «التالي» on one doctor → one call per waiting patient, none skipped (9); a doctor calling another's queue 403 (10); room fallback chain; recall and specific call; back to waiting and undo of done the same day; expected time unit tests (average, fallback, delay, «بدأ») (11); delay bounds and its effect (12); isolation cases; audit rows.
Estimated hand-written lines: ~3,800.

## From A-05-01
Rows: «التالي» (409 `already_called` with the card, `nobody_waiting`), undo of a call within 8 s (I8), recall with `recallCount` and 429 `recall_too_soon` (I6, G24), call a patient, back to waiting (G14), delay with reasons (G1) and `affectedCount`, room for the day (G3), the summary (I2), `expectedAt` on every waiting entry and in walk-in options; «دوري» (`GET /queue/mine`, G13, G15). Criteria 31, 33, 34, 35, 43.
Names: the contract replaces `POST /queue/doctors/:id/next` with `POST /queue/:queueId/next` (200 with `call: null` for «إنهاء الحالي»), and `POST /queue/delays` with `PUT`/`DELETE /queue/:queueId/delay`; adds `POST /queue/calls/:callId/undo`, `POST /queue/entries/:appointmentId/reopen` (criterion 2) and `GET /queue/mine`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~3,800 + summary ~80 + undo ~150 + recall count and limit ~90 = **~4,100**.

## Built differently from the plan
- **Branch:** the cloud session must push to `claude/dreamy-turing-75l59p`; the work lives there instead of `feat/A-05-04-next-patient-expected-time-delay`.
- **Routes:** the contract's names (A-05-01) were built: `POST /queue/:queueId/next`, `POST /queue/calls/:callId/undo`, `POST /queue/:queueId/recall`, `POST /queue/entries/:appointmentId/call`, `…/back-to-waiting`, `…/reopen`, `PUT` and `DELETE /queue/:queueId/delay`, `PUT /queue/:queueId/room`, `GET /queue/mine`. Contracts in `packages/contracts/src/queue-calls.ts`; `QueueCall` (the contract's `Call`) in `queue-card.ts`, so the error body carries it with `already_called`.
- **`expectVersion` on «التالي» is optional.** With it, a press decided on a card older than the occurrence's last call answers 409 `already_called` with the card and that call (criterion 9, G5); a version moved by anything else (an arrival) does not stop it. Without it (an offline command, A-05-09) each press calls the next waiting patient: the concurrency test proves 20 such presses at once call 20 patients once each, in order, none skipped, and 10 presses on one card call one.
- **Lock order:** every queue write, the automatic no-show included (review B1), now locks the occurrence's row before the appointment's (`openCommand` peeks at the appointment, locks its occurrence, then locks the appointment), because «التالي» locks the occurrence first and then moves two appointments; A-05-02's and A-05-03's writes took the appointment first, which could deadlock with «التالي».
- **`occurrence_not_live`** answers only when the occurrence's day is not today. The contract's "or its end + 1 h is past" was not built: A-05-02 review B2 keeps an occurrence with patients waiting or in the room on the board and callable at any hour of its day.
- **Another doctor's queue answers 404**, not 403 as the plan's test list said, as every queue write does (OD-155); a role without `queue.call` (the accountant) 403.
- **The delay:** `PUT` takes `minutes` (5–180) with an optional reason, or `started: true` («بدأ»: counts from now, even before the start); `DELETE` clears it (the card's `delay` null). Each is a `queue_delay` row (`minutes`, `started`, `cleared`); the newest is the delay now. `affectedCount` is the number of waiting patients on the card.
- **Expected time** (`appointments/queue-expected.ts`, re-exported by `queue/expected.ts`; the pure part): the base is now, or the occurrence's start when later, or the end of the visit in the room by the pace when later still; plus the delay's minutes; plus the lengths of those ahead (the doctor's pace: average room time of their last 20 visits done in 30 days, a visit under a minute not counted; else each patient's type duration). Computed on every read, never stored, over every arrived entry of the occurrence (charts a "my patients only" reader cannot see included, as `ahead`), by one reader the board, the list view and the appointment's detail share (review B2: the list view's and the detail's `queue.expectedAt` of a waiting patient is the computed time, the doctor's delay included).
- **The room** of a call and a card: the appointment's room (of the patient in the room, for the card), else the doctor's room for the day (`queue_doctor_room`), else the default room (A-05-03), else none: the call's `label` is then the doctor's name.
- **Undo of «التالي»:** the called patient goes back to waiting with their place unchanged (they were first, and nothing changed since: the occurrence's version must equal the call's `version_after`), the one done back in the room; history `back_to_waiting` and `done_undone`, audit `queue.call_undone` and `queue.reopened`.
- **Back to waiting and reopen** put a patient first among the waiting as a place by hand at the top (A-05-03's `NIL_ANCHOR`, mark `manual_order`), after any emergencies.
- **«دوري»** takes an optional `branchId`; without it the session's branch, else the first branch where the doctor has a schedule and a card today.
- **Walk-in options:** `expectedAt` only while the doctor's shift is live (a walk-in can be added only then); `delayMinutes` 0 once «بدأ»; `room` filled.
- **Calls keep their order:** a call's time is strictly after the occurrence's last call (`greatest(now, last + 1 ms)`), as A-05-03 did for emergencies and places by hand.
- **Migrations:** `20261202041559_a05_calls` (expand: `queue_call`, `queue_delay`, `queue_doctor_room`, four `queue_entry` columns `called_at`, `in_room_since`, `done_at`, `recall_count` default 0, `queue_command.kind` widened) and `20261202041600_a05_calls_policies` (ENABLE + FORCE RLS, tenant policies, grants: `queue_call` and `queue_doctor_room` SELECT/INSERT/UPDATE, `queue_delay` append-only). Rollback: drop the policies and grants; the tables and columns go with a contract migration.

- **A queue id not yet written in** (a delay or room before anyone arrived) is looked for in the session's branch, then in every branch with a schedule (review N1).
- **Recall** declares 429 in its contract; the room for the day refuses another day (409 `occurrence_not_live`, security L2); a write checks the member's reach before it takes any lock (security L3) and locks the occurrence again if the appointment moved to another between the peek and its lock (review N7).

## Review
- Reviewer: B1 (the automatic no-show could deadlock with a manual move under the new lock order), B2 (the list view's and detail's `expectedAt`), N1, N3 (429), N5 (reopen's ticket number), N7: fixed, with `apps/api/test/queue/calls-review.test.ts`. N4 (a replayed «إنهاء الحالي» answers `done: null`) to the backlog. N6 (contract readings without an owner decision): OD-176 and OD-177, open.
- Security reviewer: B1 («دوري» skipped "my patients only"): fixed and tested; L2, L3, L4 (tests for a role held in another branch): fixed or tested; L1 (column UPDATE grants on the call tables) to the backlog.

## Locked test changes
- `apps/api/test/queue/delay-room.test.ts` (type check only, OD-148): `ids.a = …` on a `Record<string, string>` failed `noPropertyAccessFromIndexSignature`; `ids` is now typed with its four keys. No assertion changed.

## Stopped at
Built, reviewed and fixed; the PR is open. Next: CI's `verify (full)`, the owner's answers to OD-176 and OD-177.

## Evidence
- `pnpm verify:full` on the code before the last test-list fix: 14 of 15 steps pass (format, instructions, lint-root, scripts-test, file-length, pub-get, drift, build, boot, ui-browser, ui-storybook, ui-storybook-build, ui-screenshots, e2e); `typecheck+lint+test` failed only on `test/contract/openapi.test.ts`, whose list of production paths lacked the ten new routes, now added (41/41 contract tests pass). Final `pnpm verify` on the last commit: format, instructions, lint-root, scripts-test, file-length, pub-get, drift and `typecheck+lint+test` pass; `e2e` failed once on the axe colour-contrast check of `clinic-web-a04-settings` (the flaky check A-05-03 recorded; no UI changed here) and passed 52/52 on the rerun.
- Earlier runs found and fixed: the new error codes' Arabic messages (`@shifa/i18n`), their error-envelope fixtures (`@shifa/api-client-ts`), a bare `QueueCall` fixture the Dart client cannot decode (dropped), and `queue_doctor_room`'s key (uuid-only primary keys: an `id`, unique per doctor, branch and day).
- Isolation suite and the RLS presence test: `@shifa/db` 68 files, 882 tests pass, with the cases `queue_call`, `queue_delay`, `queue_doctor_room` (direct and pooled); privileges pinned in `test/privileges.test.ts`.
- API: `test/queue` 18 files, 202 tests; with `test/appointments` and `test/architecture` (route matrix, table access) 43 files, 365 tests pass. Contract tests per row: `calls.test.ts` («التالي», undo, recall, call a patient, back to waiting, reopen), `calls-concurrency.test.ts`, `delay-room.test.ts` (delay, room for the day, «دوري», walk-in options' delay), `calls-review.test.ts` (list view and detail `expectedAt`).
- Reviewer and security reviewer findings: see "Review" above.

## Notes for the next session
- Every write here emits a realtime signal once A-05-05 lands; keep the post-commit hook in the store.
