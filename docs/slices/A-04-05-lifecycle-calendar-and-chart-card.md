# A-04-05 Appointment lifecycle, «مواعيد تحتاج نقلاً», calendar reads and the chart card

Status: Planned · Tier: T0 · Branch: `feat/A-04-05-lifecycle-calendar-and-chart-card`
Spec: [A-04](../specs/scheduling/A-04-appointments.md) criteria 1 (times in the branch zone), 2 (archived room's appointments), 5 (the listing), 15–19, 20 (rescheduled, confirmed, cancelled) · Requirements: SCH-04, SCH-14, SCH-18 · Decisions: OD-152, OD-155

After [A-04-04](A-04-04-booking.md) (serialised schema). Two planned slices merged by the owner (2026-11-30), above the ~4,000-line budget by the owner's choice (ADR-0032); each part ends at a checkpoint. After this slice every A-04 route exists.
Contract: delivers the rows of the A-04 screen contract that name this slice, each proven by a contract test.

## Goal
Reception confirms, cancels with a reason and reschedules an appointment (keeping its id, freeing the old time), safe against someone else's edit; every future appointment that no longer fits is listed with its cause, and nothing is ever cancelled automatically. The calendar gets everything it draws in one read per view: the day of every doctor of the branch, or one doctor's week, with appointments, queue shifts, leave and closures; the chart summary gains its «المواعيد» card.

## Plan
### Part 1 — confirm, cancel, reschedule and «مواعيد تحتاج نقلاً» (checkpoint 1)
1. **Contracts** — `ConfirmRequest`, `CancelRequest` (`reason`: `patient_request | clinic | doctor_leave | other`, `expectedUpdatedAt`), `RescheduleRequest` (new start or queue shift, doctor, room, type; `expectedUpdatedAt`), `UpdateAppointmentRequest` (note, room, source); `AppointmentHistory` (events with who and when); `NeedsMovingItem` (appointment, cause `leave | closure | week_change | room_archived | type_archived | type_limits | doctor_left_branch`, since); affected counts on the exception and week previews; codes `stale`, `appointment_cancelled`.
2. **Database** (expand only) — `appointment.cancel_reason` with a CHECK; indexes for the needs-moving query (future active appointments by doctor, branch, room, type). No new table: the listing is computed on request.
3. **API** (`modules/appointments`)
   - `POST /appointments/:id/confirm`, `/cancel`, `/reschedule`, `PATCH /appointments/:id`; each sends `expectedUpdatedAt` (409 `stale` with who and when), writes `appointment_event`; reschedule re-runs the A-04-04 checks (`slot_taken`, `outside_hours`, `shift_full`) in one transaction and frees the old range by updating it; `GET /appointments/:id` with history.
   - `GET /appointments/needs-moving?branchId=` (oldest first): each future active appointment checked against `resolveShifts`, the type's doctors and rooms, archived rooms and types, and the doctor's branch roles; cause given. Preview counts: `POST /scheduling/exceptions/preview` and the week's `…/week/preview` return the appointments a change would affect (shown before saving, never blocking).
   - Audit `appointment.rescheduled`, `.confirmed`, `.cancelled` (reason code), `.edited` (keys only).

Tests written first: each status change and reason, cancelled cannot be confirmed (15); reschedule keeps the id, frees the old slot for another booking at once, conflicts on the new one (15, edge case); 409 `stale` on every write (17); needs-moving lists an appointment for each cause — leave, closure, week change, archived room, type no longer offered by the doctor or room removed, doctor removed from the branch — oldest first, and none is cancelled (16, 2, 5); previews count them; route matrix (doctor own only); audit rows without names, phones or notes (20).

### Part 2 — calendar reads and the chart card (checkpoint 2)
1. **Contracts** — `CalendarDay` (branch, date, zone, doctors with resolved shifts, slot appointments, queue occurrences with their numbers in order, leave and closures), `CalendarWeek` (one doctor, seven days of the same shape); appointment items carry the patient's display name and file number (on screen only; not in URLs or logs); `PatientAppointmentsCard` (upcoming, `pastCount`, `allowed.book`).
2. **Database** — none planned; a benchmark on the synthetic generator (20 doctors × a month) decides whether an index is added.
3. **API**
   - `GET /appointments/calendar/day?branchId=&date=`, `GET /appointments/calendar/week?doctorId=&branchId=&from=`; owner, receptionist, assistant and accountant see every doctor, a doctor only their own (others left out, not 403), branch-scoped roles their branches, support read; charts hidden by "my patients only" (A-03-07) are shown as busy without a name.
   - `GET /patients/:id/appointments` (the card; behind the A-03-07 visibility predicate, no extra read audit: the chart open already wrote one) and `allowed.book` from `appointments.manage`.
   - Generator: the synthetic week of A-04-04 made visible in the e2e seed (two branches, both modes, a leave, a closure, an overbooked appointment).
4. **Web, Flutter** — none (A-04-07).
5. **End-to-end** — none.

Tests written first: day and week shapes in the branch zone, a DST zone day (1, 18); doctor sees only their own, branch-scoped role only its branches, accountant read-only, support read (18, route matrix); chart card upcoming and past count, none, upcoming only (19); contract tests of both; leak test (no names in logs or spans of the calendar route).

Estimated hand-written lines: ~8,300 (re-estimated at A-04-01 checkpoint 3; see «From A-04-01»). Earlier estimate: (part 1 ~3,600, part 2 ~2,600; shared appointment reads counted once).

## From A-04-01 (design slice, owner 2026-11-30)
- **Contract rows to deliver and prove** ([screen contract](../specs/scheduling/A-04-screen-contract.md)): appointment detail (with `clinicPhone`, `history[].channel`), confirm with `channel`, cancel with reason keys, reschedule (a queue move takes the next number), 409 `appointment_past` and `stale` with who and when; «مواعيد تحتاج نقلاً» (`counts`, `cause` and `doctorId` filters, `nearest`, `causeAt`, nearest first, the count route); calendar day (`groupBy=room`), week and month routes; the chart card (`lastTypeIdByDoctor`, `cancelledCount`, the doctor and branch restrictions) and `GET /patients/:id/appointments/history`; and every preview: schedule save, exception, type limits, room archive, branch zone.
- **Spec criteria added:** 34–38 (lifecycle rules, WhatsApp and call links need only `clinicPhone`, confirmation channel, «تحتاج نقلاً» entry and order and filters and nearest move, the calendar's list, room, print and month views, the chart card rules and full history), and the preview and count parts of 22–24, 29, 30.
- **Drawings:** `A04Detail`, `A04NeedsMoving`, `A04Calendar`, `A04ChartCard`, and the settings boards for the previews.
- Re-estimated (2026-11-30): ~8,300 lines (+~2,100: the counts moved from A-04-02 and A-04-03 and the review's additions ~200, five preview routes ~500, month route ~250, room grouping ~150, needs-moving filters, counts and nearest ~250, chart card rules and history ~300, confirmation channel, `appointment_past` and queue moves ~250, `clinicPhone` and `lastTypeIdByDoctor` ~100, more tests ~100); part 1 ~4,400, part 2 ~3,900. Above the budget by the owner's choice (eight slices kept, 2026-11-30).
- **Where the plan above differs from the contract, the contract wins** (reviewer, 2026-11-30): causes `doctor_leave`, `branch_closure`, `hours_changed`, `room_archived`, `type_limits`, `doctor_left_branch` (an archived type moves nothing, criterion 24: no `type_archived` cause, and the test for it is dropped); routes `/scheduling/needs-moving` and `/scheduling/calendar/day|week|month`; nearest first (criterion 36); another doctor's `doctorId` for a doctor answers 404 `not_found`; no hidden-chart shape is needed (a doctor sees only their own calendar, and booking makes them a treating doctor, A-03 criterion 10). Added by the review: `includePhone` on the day route (with `appointments.manage`), `patient.contactPhone` and `clinicPhone` in the needs-moving answer, `fromQueueNumber` and `queueNumber` in `history[]`, 409 `appointment_past` on reschedule; and, moved here from A-04-02 and A-04-03, every count that reads appointments: `usedCount`, `lastUsedAt`, `futureCount`, `todayCount`, `affectedCount`, `movedToNeedsMoving`, `returnedFromNeedsMoving`.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- A-05 adds arrival to done; keep the status transitions in one table of allowed moves.
- After this slice every A-04 route exists; the UI code slices check the contract against it.
