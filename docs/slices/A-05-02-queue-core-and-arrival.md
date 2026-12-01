# A-05-02 Queue core: today's queues, arrival, no-show and devices

Status: Planned · Tier: T0 · Branch: `feat/A-05-02-queue-core-and-arrival`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 1–4, 7, 13, 27 (device ids), 30 (arrival, no-show) · Requirements: SCH-17, SCH-18 (OD-165), SCH-27 · Decisions: ADR-0031, OD-165, OD-171

After [A-05-01](A-05-01-design-and-screen-contract.md); first API slice. Contract: delivers the rows of the A-05 screen contract that name this slice, each proven by a contract test.

## Goal
Reception sees each doctor's queue for today (every source of appointment), marks «حضر» and the patient waits with a ticket number from the occurrence counter; unarrived bookings become no-show an hour after the shift, by themselves or by hand, and either is undone the same day; every move records who, when and the device; each chart counts its no-shows.

## Plan
1. **Contracts** — `AppointmentStatus` gains `waiting`, `in_room`, `done`, `no_show`; `AppointmentSource` gains `walk_in`; `QueueEntry` (appointment, ticket number, arrived at, order position, marks), `DayQueue` (per occurrence: doctor, branch, shift, mode, entries in order); `GET /queue/day` (branch, date = today); `POST /appointments/:id/arrive`, `/no-show`, `/undo-no-show`; codes `invalid_transition`, `not_today`; `noShowCount` on the chart summary, the appointment detail and the booking chart pick.
2. **Database** (expand only) — `queue_entry` (tenant_id, appointment, occurrence key, ticket number, arrived_at, manual position, emergency reason, device, by): FORCE RLS, classification, isolation case direct and pooled; ticket number from A-04's occurrence counter in the arrival transaction; `appointment_event` gains the device column; `patient.no_show_count` (or a counted view; decided in the plan session by the merge path); `member_device` (tenant, member, device id, label, created, revoked) with FORCE RLS; merge registry steps for `queue_entry` and the count (A-03-08 start-up check).
3. **API** (`modules/queue`, new; `/add-endpoint`) — the A-04 move table (`lifecycle.ts`) extended with the A-05 moves, one table for refusals and `allowed`; arrival window (shift day start to end + 1 h, branch zone, injected clock); the auto no-show job (one hour after each occurrence ends, actor `system`, idempotent, safe across two API instances); permissions `queue.view`, `queue.manage` (doctor own, branch-scoped roles in their branches, support read); device ids issued per member and device (`POST /devices`) and bound into the session, every move records it; audit `queue.arrived`, `queue.no_show` (manual or system), `queue.no_show_undone` without names, phones or notes.

Tests written first: move-table unit tests (every allowed and refused pair); arrival in and out of the window, `not_today`, ticket numbers per occurrence without gaps under 20 parallel arrivals (7); auto no-show job on the fake clock, its undo, a second run does nothing (4); no-show count up (manual, system), down on undo, moved by merge (13); a device id of another member refused; route matrix (doctor own, accountant view only, support read); isolation cases; audit rows carry no personal data.
Estimated hand-written lines: ~4,300.

## From A-05-01
Rows of the [contract](../specs/scheduling/A-05-screen-contract.md): «الدور اليوم» the day, no shifts, search (I3), «حضر», no-show and its undo; arrival in A-04's list and detail (`AppointmentCard` statuses and `queue` fields, `history[]` with `deviceLabel` and `deviceTime`, `noShowCount`); `noShowCount` in A-03 search and A-04's chart card. Spec criteria 31 (the card's data), 32 (search), 36 (manual no-show), 39 (history, late arrival, `not_today`). Contract tests for each row; `POST /queue/search` takes its text in the body only.
Names: the contract replaces the plan's `GET /queue/day` and `DayQueue` with `GET /queue/today` and `QueueCard`; undo of a no-show is `POST /appointments/:id/arrive` from `no_show` (no `/undo-no-show`); device registration is `POST /devices`; the history keeps A-04's `action` field and gains the queue values; also `GET /queue/:queueId/list` (the doctor's list print). The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~4,300 + search ~200 + history devices ~80 + counts in other answers ~40 = **~4,600**, over the budget: checkpoint 1 after the move table, arrival and the device registry; checkpoint 2 the day read, search and no-shows.

## Stopped at
Built (contracts → db → API); review and PR next. Branch: the cloud session's `claude/modest-dirac-7xnjno` (docs/process/cloud-sessions.md §4).

## What was built
- **Contracts** (`packages/contracts/src/queue.ts`, `appointment-status.ts`): `AppointmentStatus` gains `waiting`, `in_room`, `done`, `no_show`; `AppointmentSource` gains `walk_in` (a booking takes `BookingSource`, the old two: walk-ins come through the queue); `QueueEntry`, `QueueCard`, `QueueToday`, `QueueSearch*`, `QueueList`, `QueueCommandRequest`, `QueueMoveResult`, `RegisterDeviceRequest`, `DeviceRef`; routes `GET /queue/today`, `POST /queue/search`, `GET /queue/:queueId/list`, `POST /appointments/:id/arrive`, `POST /appointments/:id/no-show`, `POST /devices`; `AppointmentPatient.noShowCount`, `PatientSearchResult.noShowCount`; `AppointmentQueue.arrivedAt` and `ahead`; history `actorKind`, `deviceLabel`, `deviceTime`, `ticketNumber` and the queue `action` values; detail `allowed.arrive`/`noShow`, `dayRefusal`, `lateArrival`; error codes `invalid_transition` (with `status`), `not_today`, `outside_arrival_window`, `device_mismatch`, `label_taken`, `command_id_taken`; reason `too_short`.
- **Database** (expand only): `20261201141737_a05_queue` (tables `member_device`, `queue_occurrence`, `queue_entry`, `queue_command`; `appointment_event.device_id`, `device_time`, `by` nullable for the system; the status, source and event-kind checks widened) and `20261201141738_a05_queue_policies` (ENABLE + FORCE RLS, tenant policies, grants: no DELETE anywhere, `queue_command` append-only). Classification and an isolation case each (direct and pooled). Rollback: drop the policies and grants, then the tables in a contract migration; the widened checks stay.
- **API**: permissions `queue.view`, `queue.manage`, `queue.call`, `queue.setup.manage`, `queue.offline` with the spec's grants (PLT-46); module `queue` (reads, moves, devices; one writer `queue-store.ts`); the move table in `appointments/lifecycle.ts` and the day rules and base order in `appointments/queue-rules.ts` (re-exported by `queue/day-rules.ts`, `queue/order.ts`); the queue id `queue/queue-id.ts` (UUID v5 of the occurrence in the clinic's namespace); audit `queue.arrived`, `queue.no_show` (`by`: manual/system), `queue.no_show_undone`, `queue.device_registered`, `queue.device_bound` (ids, numbers and keys only).

## Decisions taken in the build (reported to the owner)
1. **No-show count is counted, not stored**: `count(*)` of the chart's `no_show` appointments. A merge moves the appointments, so it moves the count; no merge registry step and no counter to repair. Index `appointment_tenant_id_patient_id_idx` serves it.
2. **The automatic no-show runs in the queue's reads** (`GET /queue/today`, the search, the list; not in a support session): only the guard issues a tenant scope (A-01b criterion 8, ADR-0043), so a process-wide timer cannot reach a clinic's rows. Each due booking is locked and checked again, so two readers or two API instances mark it once. Effect: the no-show is recorded at the first queue read after its due time (reception's board refreshes all day; A-05-05's realtime and A-05-08's pull also read). A timer would need a new owner decision (a system scope or a SECURITY DEFINER sweep).
3. **`409 invalid_transition` carries `status`, not the card**: the contract said "the card redrawn from `card`"; an error body never holds names (spec "Money, abuse and privacy"), so the screen refetches the card. Contract row to be updated with the owner.
4. **Arrival does not run the automatic no-show**: between the end + 1 h and the next read, «حضر» answers `outside_arrival_window`; after the sweep it is the same-day undo. At the end + 1 h exactly arrival is still open and the card then moves on to the next occurrence.
5. **Search**: four digits or more match the phone's end or a file number; fewer digits a file number only, and `too_short` when none of today's patients holds it; names match the start of name words (Arabic folded).
6. **`POST /devices` with `deviceId`** binds a device the member registered before to the new session (the offline device after a new sign-in); another member's or a revoked one answers 403 `device_mismatch`.
7. **`GET /queue/:queueId/list`** reads the occurrence's branch from its row once written in, else the session's branch.
8. **Dart client size budget** raised to 980 files and 38,600 lines (about 1.5 × the 652 files and 25,726 lines this slice reached), as `scripts/drift.config.mjs` asks.

## Locked test changes
None.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- Keep one writer of a queue entry (a store) so A-05-03, A-05-04 and the offline commands (A-05-09) add their moves to it, and each write bumps the change counter added in A-05-08.
