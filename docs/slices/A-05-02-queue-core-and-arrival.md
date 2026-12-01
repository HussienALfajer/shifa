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
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- Keep one writer of a queue entry (a store) so A-05-03, A-05-04 and the offline commands (A-05-09) add their moves to it, and each write bumps the change counter added in A-05-08.
