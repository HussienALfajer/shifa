# A-05-03 Order, walk-ins, emergency and queue settings

Status: Done (#231, 2026-12-01) · Tier: T0 · Branch: `feat/A-05-03-order-walk-ins-and-settings`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 5, 6, 8, 29 (per doctor × branch, branch ticket settings), 30 (emergency, manual move), 33 (order menu), 36 (passed number), 38, 44 (G16, G17) · Requirements: SCH-16 (walk-in numbers), SCH-20, SCH-21, SCH-23 · Decisions: ADR-0032, OD-164, OD-172, OD-174, OD-175 · Contract: [screen contract](../specs/scheduling/A-05-screen-contract.md) rows «الدور اليوم» (order and marks), Emergency, Order, «مراجع بدون موعد» (doctors in a shift now, Add), «إعدادات الدور» (Settings, Save a doctor's rule or room, Save the branch's ticket and label)

After [A-05-02](A-05-02-queue-core-and-arrival.md) (merged; serialised schema). Before [A-05-04](A-05-04-next-patient-expected-time-delay.md). Refined (2026-12-01) against the code A-05-02 built: one slice in **two parts, each ending at a green, committed checkpoint**, above the ~4,000-line budget by the owner's choice (ADR-0032). The second-session critique of A-05's T0 plans was waived by the owner (roadmap, A-05).

## Goal
The waiting list is ordered as the clinic expects: by appointment time with late arrivals placed by arrival, walk-ins after every N booked or by arrival, queue numbers called in order with absent patients re-entering after the next one; reception adds a walk-in (past capacity if needed), marks an emergency with a reason, moves and skips; the owner sets each doctor's walk-in rule and default room per branch, and the branch's ticket width and label.

## Plan
Code lives in `apps/api/src/modules/queue/` (the writer stays `queue-store.ts`, the pure rules stay in `appointments/queue-rules.ts` beside the move table). Every write takes `commandId` and `deviceTime`, claims it in `queue_command` (a repeat returns the stored state), records the session's device, bumps the occurrence's `version` and writes one history row and one audit row (ids and keys only). Web and Flutter: none.

### Part 1: the order, emergency, moves and settings (checkpoint 1, ~2,500 lines)
1. **Contracts** (`packages/contracts/src/queue.ts`, a new `queue-settings.ts`):
   - `POST /queue/entries/:appointmentId/emergency` (`commandId`, `deviceTime`, `reason` `pain | trauma | bleeding | other`) → `card`;
   - `POST /queue/entries/:appointmentId/move` (`commandId`, `deviceTime`, `expectVersion`, `to` `up | down | skip | after` with `appointmentId`) → `card`; 409 `stale` carries the fresh card (the contract's stale rule), 409 `invalid_transition` carries `status` only (A-05-02 decision 3);
   - `QueueSettings`: `GET /queue/settings?branchId=` (`doctors[]` with `memberId`, `name`, `modesSummary`, `walkInRule`, `n`, `defaultRoomId`, `pending` (a rule saved for the next occurrence: `walkInRule`, `n`, `appliesFrom`); `rooms[]`; `branch` `ticketWidth`, `ticketLabel`; `updatedAt`), `PATCH /queue/settings/doctors/:memberId?branchId=` (→ the row and `appliesFrom`), `PATCH /queue/settings/branch/:branchId` (→ `branch`); 409 `stale` on `expectedUpdatedAt`;
   - `QueueEntry.marks` fills `manual_order` and `passed_number`; error codes as listed in the contract rows.
2. **Database** (expand only; `/db-migration`, `/rls-policy`):
   - `queue_setting` (tenant, doctor member, branch, `walk_in_rule`, `n` 1–10, `applies_from`, `default_room_id`, set by, set at): one row per doctor × branch × `applies_from`, so a rule saved mid-shift waits for the doctor's next occurrence (G16) while the old one still orders today; the default room applies at once (G17). FORCE RLS, tenant policy, SELECT and INSERT and UPDATE (no DELETE), classification, isolation case direct and pooled, foreign keys with `tenant_id` to member, branch, room.
   - `queue_entry` gains `manual_after uuid` (the entry it follows; a nil UUID for the top), `manual_at` and `placed_after uuid` (a walk-in's place by the rule, fixed at its arrival, OD-175); the unused `manual_position` stays and is dropped in a later contract migration (backlog).
   - `queue_occurrence` gains `walk_in_rule` and `walk_in_n`, frozen at its first write, so one occurrence keeps one rule all day.
   - `queue_command.kind` widened with `emergency`, `move`, `walk_in` (part 2's value, added once).
   - The branch's ticket settings are two declared keys of A-02-04's settings cascade at branch scope (`queue.ticket_width` `58 | 80`, default 80; `queue.ticket_label` `doctor_and_room | room`): no table or column (A-05-06's "branch settings columns" are dropped from its plan).
3. **API**:
   - `orderQueue()` pure, in `appointments/queue-rules.ts`, replacing `waitingOrder()` for every reader (board, search, list, detail's `ahead`): emergencies first by their time; then the base order: slot mode by time with a patient more than 10 minutes late placed by arrival, queue mode by number with a patient whose number passed while absent placed right after the next waiting patient (mark `passed_number`, OD-172); walk-ins placed by the occurrence's rule: `every_n` after N booked of those waiting when the walk-in arrived (a booked patient arriving later goes behind it, OD-175), `arrival` everyone by arrival; then manual places: an entry with `manual_after` follows its anchor, an anchor that left waiting hands its place on (the entry moves up), kept until the entry leaves waiting (criterion 8). A walk-in's `placed_after` works the same way without the `manual_order` mark.
   - Emergency (`queue.emergency` audit with the reason key; history `emergency`); move up, down, after a patient and skip (after the next waiting patient), each stored as an anchor (`queue.moved` with `to`; history `moved_in_queue`), behind `expectVersion`.
   - Settings service: `queue.setup.manage` (owner; a support session reads), doctors of the branch from A-04's schedules, `appliesFrom` = the start of the doctor's next occurrence in the branch when one is live now, else now; rooms active and of the branch only (404 otherwise); audit `queue.settings_changed` (keys and ids).
   - Backlog A-05-02 N2 settled here: an appointment already in `queue_entry` keeps its stored `queue_id`, so an exception added during the day does not regroup its entries, numbers or `version`.
4. **Route matrix, OpenAPI and Dart client** regenerated; contract tests per row.

Tests written first: `queue-order.test.ts` (unit: N = 1, 2 and 10; arrival mode; late by 9 and 11 minutes; queue numbers; a number passed while absent; two emergencies; up, down, after and skip; a manual place surviving a new arrival; an anchor called away; a rule change mid-day not applied until the next occurrence); `emergency-move.test.ts` (API: each `to`, `stale` with the card, `invalid_transition` not waiting, a replayed `commandId`, the doctor's own queue only, a branch-scoped role in another branch 404, support 403, history and audit rows without names); `settings.test.ts` (validation of `n`, `stale`, an archived or another branch's room 404, `appliesFrom` during a live shift, branch ticket keys through the cascade, the route matrix); isolation case `queue_setting`; the N2 regrouping case.

### Part 2: walk-ins (checkpoint 2, ~1,900 lines)
5. **Contracts**: `GET /queue/walk-in-options?branchId=` (`doctors[]`: `memberId`, `name`, `queueId`, `room`, `mode`, `available`, `reason` `before_shift` with `startsAt` or `ended`, `ahead`, `expectedAt` (null until A-05-04), `delayMinutes` (null until A-05-04), `placeAfter[]` (display names), `rule`, `nextNumber`, `overCapacity`); `POST /queue/walk-ins` (`commandId`, `deviceTime`, `branchId`, `doctorMemberId`, `typeId`, `patientId` or `newPatient` (A-03's quick fields)) → `entry`, `patient` (`id`, `fileNumber`), `card`, `ticket` (null until A-05-07); 409 `no_shift_now`, 400 `validation_failed`.
6. **Database** (expand): the two A-04 exclusion constraints (`appointment_doctor_excl`, `appointment_room_excl`) re-made in a new migration with `AND source <> 'walk_in'`, so a walk-in in a slot shift holds no calendar time (OD-174); added as `NOT VALID` then validated, in one migration, with a test that a slot booking still cannot overlap another.
7. **API**: the walk-in in one transaction: the chart through A-03's register path when `newPatient` (file number, request hash, duplicates checked before by the screen), then the appointment with source `walk_in`, status `waiting`, the type's duration from now, no room; in a queue shift the next number from `appointment_queue_counter` past the capacity (mark `over_capacity`, criterion 6), in a slot shift a ticket number from the same counter (criterion 7); its `placed_after` by the rule; the occurrence must be live or before its start the same day (409 `no_shift_now` otherwise; a doctor with two shifts uses the current one); `queue.manage` plus `patients.create` for a new chart; audit `queue.walk_in` (ids and numbers); history `created` with `source: walk_in` and `arrived`. Walk-in options: the doctors of the branch with an occurrence today, `available` only while live (`before_shift`, `ended` otherwise), `placeAfter` from `orderQueue()` with a would-be entry.

Tests written first: `walk-ins.test.ts` (a slot walk-in beside a full slot day and no overlap refused; queue-number walk-ins past capacity marked «فوق السعة»; `no_shift_now` before the day's first shift ends and after the last; a doctor with two shifts; a new chart and the walk-in in one transaction, rolled back together; a replayed `commandId`; 20 parallel walk-ins get numbers 1–20 without gaps; `patients.create` missing 403; history, audit, no names); `walk-in-options.test.ts` (available, before, ended; `placeAfter` for N = 2 and arrival; `nextNumber` and `overCapacity`); the exclusion migration test; the route matrix rows.

### At every checkpoint
`pnpm verify` green and a commit; `Stopped at` updated. At the end: `pnpm verify:full` (migrations and the isolation suite), the `reviewer` and `security-reviewer` agents on the whole diff, blocking findings fixed.

Estimated hand-written lines: ~4,400 (part 1 ~2,500: contracts ~250, migration and isolation ~300, `orderQueue()` ~250 with its tests ~650, emergency and moves ~250 with tests ~400, settings ~300 with tests ~400 less shared fixtures; part 2 ~1,900: contracts ~150, exclusion migration ~80, walk-in and options ~550, tests ~1,100), above the budget by the owner's choice (2026-12-01). Earlier: ~3,900, then ~4,100 at A-05-01 checkpoint 3.

## Owner's answers (2026-12-01)
- **OD-174**: a walk-in in a slot shift holds no calendar time; it enters the queue by the rule and does not stop a later booking.
- **OD-175**: a walk-in keeps the place its ticket showed; a booked patient arriving later with an earlier time goes behind it; reception may move either by hand.
- Plan approved as one slice in two parts with checkpoints (sixteen slices stay).

## From A-05-01
Rows: «الدور اليوم» emergency and order; «مراجع بدون موعد» doctors in a shift now (`GET /queue/walk-in-options` with `ahead`, `placeAfter`, `nextNumber`, `overCapacity`; I13) and `POST /queue/walk-ins` (with a new chart in one transaction, 409 `no_shift_now`); «إعدادات الدور» (`GET /queue/settings`, the doctor and branch PATCH routes, `appliesFrom`). Criteria 33 (order menu), 36 (passed number), 38, 44 (G16, G17).
Names: settings are `GET /queue/settings` with two PATCH routes (`/queue/settings/doctors/:memberId`, `/queue/settings/branch/:branchId`), not one `PATCH /queue/settings`; walk-ins `POST /queue/walk-ins` and `GET /queue/walk-in-options`. The contract wins where the plan above differs.

## Read in from A-05-02 (2026-12-01)
- The schema already holds `queue_entry.emergency_reason` and the history kinds `emergency` and `moved_in_queue`; the board already marks `emergency`, `walk_in`, `late_arrival` and `over_capacity`; `queue.setup.manage` is in the catalogue with the owner's grant.
- One writer (`queue-store.ts`), the command claim, the occurrence lock order (appointment, occurrence, counter) and the `version` bump are reused, not repeated.
- Backlog closed into the plan: A-05-02 review N2 (queue id follows the day's shifts). Left in the backlog: N4 (list's branch), N5 (moves without a device), N6 (shifts near midnight).
- A-05-04 reads `default_room_id` for the room fallback (`room.source: default`) and fills `expectedAt` and `delayMinutes` in the walk-in options.

## Stopped at
Part 1 built (checkpoint 1): contracts, migrations `20261201201607_a05_order_settings` (expand) and `20261201201611_a05_order_settings_policies`, `orderQueue()`, «طارئ», moves, settings, N2. Part 2 built (checkpoint 2): walk-in options, walk-ins with a new chart in one transaction, migration `20261201212325_a05_walk_in_no_time` (expand). Next: `verify:full`, the reviewers, the PR.

## Built differently from the plan
- **Branch:** the cloud session must push to `claude/trusting-einstein-b6a1p8`; the work lives there instead of `feat/A-05-03-order-walk-ins-and-settings`.
- **The card in 409 `stale`:** `ErrorBody.card` (a `QueueCard`) carries the fresh card. The card's schemas moved from `queue.ts` to `queue-card.ts`, and `ShiftMode` to `shift-mode.ts` (re-exported from `schedules.ts`), so `errors.ts` imports them without a cycle. Names and ids are unchanged.
- **The pure order** lives in `appointments/queue-order.ts` (beside `queue-rules.ts`, which keeps `waitingOrder()` for A-05-02's unit test); every reader (board, search, list, detail's `ahead`) uses `orderQueue()`.
- **Emergency time:** `queue_entry.emergency_at` was added beside `emergency_reason`, so emergencies are ordered by their time. The `emergency_at` and `manual_at` stamps are strictly increasing within an occurrence, so two moves in the same millisecond keep their order.
- **A passed queue number** is fixed at arrival in `placed_after` (like a walk-in's place) when a higher number of the occurrence is already in the room or done; the mark `passed_number` is a booked entry with `placed_after`.
- **Who saved, with `stale`:** a settings save answers `updatedByName: null`.
- **`updatedAt` of the settings** is the branch's last save of a doctor row or a ticket key; every save moves it on by at least 1 ms.
- **A role held in another branch only** answers 403 `branch_not_held` for «طارئ» and moves, as A-05-02's writes do (the queue contract's access rule), not 404 as the plan's test list said.
- **The exclusion constraints** (migration `20261201212325_a05_walk_in_no_time`): PostgreSQL has no `NOT VALID` for an exclusion constraint, so each is dropped and added again in the migration's one transaction (a short lock on `appointment` while the GiST index is built). The test reads both definitions (`source <> 'walk_in'`, validated); the API test proves a booking can take a walk-in's time and two slot bookings still clash.
- **A walk-in's chart** is A-03's full `CreatePatientRequest` (`newPatient`), registered through `registerChart()`, which `PatientsService.create` now calls too (`patients/register.ts`). It needs `patients.manage`, A-03's register permission: the catalogue has no `patients.create`, so the planned "`patients.create` missing 403" case is not a test (every role with `queue.manage` holds `patients.manage`).
- **The walk-in's id** is its `commandId`, so a repeat finds and answers the same walk-in.
- **A walk-in needs a live shift** (409 `no_shift_now` before the shift and after it), as criterion 38 and the options' `available` say; the plan's "or before its start the same day" was not built.
- **A walk-in's history:** `created` (A-04's row, source `walk_in`, with `appointment.created`) and `arrived` (with `queue.walk_in`: the ticket number and whether the chart is new).
- **After the day's last shift:** the test uses a doctor whose only shift ends at 13:00, so the test clock stays within the sessions' 12-hour limit.

## Locked test changes
- `apps/api/test/queue/emergency-move.test.ts` (fixture, OD-148): a support grant is opened by the database's time and checked against the test clock, which runs hours ahead, so the grant failed with 500 once the clock had moved. The support session's two writes now run in `beforeAll` before the clock moves; the test still asserts 403 for both. No assertion was loosened.

## Evidence
- `pnpm verify` at checkpoint 1: all steps green after fixes (API 1,547 tests; two flaky failures seen once and passing alone: `patient-field-pattern-cost` timing under load, and an axe colour-contrast check in `clinic-web-a04-settings` e2e; 52/52 e2e on rerun). At checkpoint 2: `all green`.
- `pnpm verify:full` after the review fixes: `all green`, 15 steps pass (format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test, build, boot, ui-browser, ui-storybook, ui-storybook-build, ui-screenshots, e2e).
- Isolation suite: in `@shifa/db` tests, with the new `queue_setting` case (direct and pooled); `queue_setting` privileges pinned in `test/privileges.test.ts`.
- Reviewer (four blocking, three non-blocking) and security reviewer (no blocking, five non-blocking), all fixed in this slice, each with a test in `apps/api/test/queue/order-review.test.ts`:
  1. Free time counted a walk-in's time as taken: `holdsTime` leaves walk-ins out (OD-174).
  2. «طارئ» after a place at the top by hand was not first: the top by hand is now the top after the emergencies.
  3. / N1. Two moves at once both passed `expectVersion`: a move locks the occurrence row before it reads the version.
  4. The walk-in rule reordered queue-number shifts: a queue shift orders by number (`ruleFor(rule, 'queue')`), walk-ins at their own number (criterion 6).
  5. A chart-limited member's card ordered only what they see: the order is made of every entry, then filtered; `ahead` counts all.
  6. A rule saved after an early arrival had frozen today's occurrence showed as in force: an occurrence written in before its start counts as started.
  7. A move with nowhere to go wrote history and the mark: it now writes nothing.
  - N2. A walk-in's replayed `newPatient` now needs the chart active and seen by the member.
  - N3. A walk-in command id sent again for another walk-in answers 409 `command_id_taken` (the create hash is compared).
  - N4. A command id naming another appointment, or a chart id taken at the same moment, answers 409 instead of 500.
  - N5. A walk-in's doctor joins the chart's treating doctors, as a booking does.

## Notes for the next session
- Walk-in registration of a new chart reuses A-03's register path (client id, duplicates); no new chart route.
