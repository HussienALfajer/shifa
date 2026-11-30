# A-04-04 Booking: slots without double booking, queue numbers and overbooking

Status: Planned · Tier: T0 · Branch: `feat/A-04-04-booking`
Spec: [A-04](../specs/scheduling/A-04-appointments.md) criteria 8–14, 20 (appointment created, overbooked flag) · Requirements: SCH-03, SCH-06, SCH-13 to SCH-16, SCH-18 (booked), A-03 criterion 10 · Decisions: ADR-0004, ADR-0031, OD-151 to OD-154

After [A-04-03](A-04-03-working-hours-and-exceptions.md) (serialised schema). Two planned slices merged by the owner (2026-11-30), above the ~4,000-line budget by the owner's choice (ADR-0032); the most sensitive A-04 slice (concurrency), so each part ends at a checkpoint with its concurrency tests green, and the reviewer may be run per part.
Contract: delivers the rows of the A-04 screen contract that name this slice, each proven by a contract test.

## Goal
Reception (and a doctor for their own calendar) sees a doctor's free slots for a type and books a chart into one; PostgreSQL makes a double booking of a doctor or a room impossible, and a replayed create returns the stored appointment. Reception books the next number of a queue shift with its expected time, never sharing or reusing a number; the owner, a doctor and anyone switched on books a marked, audited «حجز إضافي» over a conflict or past capacity.

## Plan
### Part 1 — slot booking (checkpoint 1)
1. **Contracts** — `AppointmentSource` (`phone | in_person`), `AppointmentStatus` (`booked | confirmed | cancelled`; A-05 extends it), `CreateAppointmentRequest` (client `id` uuid, `patientId`, `doctorId`, `branchId`, `typeId`, `start`, optional `roomId`, `note` ≤ 200, `source`), `Appointment` (with `end`, `bufferEnd`, `room`, `overbooked: false`, `queueNumber: null`, `updatedAt`), `FreeSlotsQuery` (doctor, branch, type, from, to ≤ 31 days) and `FreeSlots` (per day: starts as instants; the next free day when a day has none); codes `slot_taken` (Arabic message «هذا الوقت حُجز للتو»), `outside_hours`, `room_unavailable`, `type_not_offered`, `appointment_id_taken`.
2. **Database** (expand only)
   - `appointment` (tenant_id, id client-chosen, patient `(tenant_id, patient_id)` FK, doctor member, branch, type, room nullable, `starts_at`, `ends_at`, `buffer_until`, status, source, note, overbooked, queue fields (set by part 2), create_hash, created/updated by and at): ENABLE + FORCE RLS, classification `appointment` (personal: the note), isolation case direct and pooled; CHECK `ends_at > starts_at`, note length.
   - Exclusion constraints with `btree_gist` (already installed): `(tenant_id, doctor_member_id, tstzrange(starts_at, buffer_until)) WHERE status <> 'cancelled' AND NOT overbooked` and the same on `room_id`; across branches by construction.
   - `appointment_event` (tenant_id, appointment, kind, at, by, data jsonb of codes only): the history every change writes (criterion 15 extends it).
   - A-03 merge registry: the merge step for `appointment.patient_id` (and `appointment_event` has no chart key), so the API's start-up check passes.
   - Generator: a week of synthetic appointments that respects the constraints.
3. **API** (`modules/appointments`, new; `/add-endpoint`)
   - Permissions `appointments.view` and `appointments.manage` in the catalogue; a doctor holds them for their own calendar only (the scope check in one place, reused by A-04-05).
   - `freeSlots()` pure: from `resolveShifts` (A-04-03), the step from each slot shift's start, start + duration + buffer inside the shift, no overlap with the doctor's active appointments, at least one of the type's rooms free when it lists rooms, past starts (branch zone, injected `Clock`) dropped; `GET /appointments/free-slots`.
   - `POST /appointments`: chart visible to the member (A-03-07 predicate), type offered by the doctor, start on a resolved slot shift (`outside_hours` otherwise), room chosen automatically among the type's free rooms or checked; insert in one transaction; exclusion violation → 409 `slot_taken`; replay by id and body hash → the stored appointment (201), another body → 409 `appointment_id_taken`; doctor joins the chart's treating doctors (A-03-04 write path).
   - Audit `appointment.created` (overbooked false, source; no name, phone or note); the note never in logs, spans or errors.

Checkpoints: (a) contracts, schema, constraints and the merge step with their tests green; (b) `freeSlots` unit-tested; (c) the routes and the concurrency tests.

Tests written first: free-time unit tests — multi-shift day, leave and closure, buffer not crossing the shift end, type longer than the shift, room intersection, past starts, each step (8); booking a slot with an automatic and a chosen room, note limit, treating doctor added (10); replay returns the stored appointment, different body 409 (11); concurrency: 50 parallel bookings of one slot → 1 created and 49 × 409 `slot_taken`; one room across two doctors; one doctor across two branches; `outside_hours` (12); merge moves appointments to the kept chart; route matrix (doctor own only, accountant none, support read); isolation cases; leak test of the note; audit row (20).

### Part 2 — queue numbers and overbooking (checkpoint 2)
1. **Contracts** — `QueueOccurrence` (doctor, branch, date, shift start and end, capacity, `taken`, `nextNumber`, `nextExpectedAt` = start + (number − 1) × length ÷ capacity), `GET /appointments/queue-occurrences` query (doctor, branch, from, to ≤ 31 days); `CreateAppointmentRequest` gains `queueShift` (date + shift start) as the alternative to `start`, and `overbook: true`; `Appointment` gains `queueNumber`, `expectedAt`, `overbooked`; codes `shift_full`, `overbook_not_allowed`.
2. **Database** (expand only) — `appointment_queue_counter` (tenant_id, doctor member, branch, date, shift start; `last_number`): FORCE RLS, isolation case; numbers taken by `INSERT … ON CONFLICT DO UPDATE … RETURNING` in the booking's transaction (a failed save rolls back, a cancellation never returns a number); CHECK on `appointment`: queue fields set together; unique `(tenant_id, doctor, branch, queue date, shift start, queue_number)`.
3. **API**
   - Queue booking in the part 1 write path: occurrence resolved (A-04-03), capacity checked against the counter → 409 `shift_full`; no exclusion range for queue appointments (the start is the shift start; reported in the contract).
   - Permission `appointments.overbook` as a sensitive key (owner and doctor by default, switchable for receptionist and assistant, A-01b sensitive keys); overbook skips the exclusion constraints (`overbooked = true`), past capacity takes the number after the last; 403 `overbook_not_allowed` otherwise.
   - Audit `appointment.created` with `overbooked: true`.

Tests written first: occurrences with capacity, taken and expected times, extra queue shifts, leave removes an occurrence (9); concurrency: two receptionists × 30 bookings of one occurrence → numbers 1–30 without duplicates or gaps, the 31st `shift_full`; a cancelled number is not reused (13); overbook by owner, doctor, receptionist with and without the switch, over a slot and past capacity, flag, number after the last, audit row (14, 20); an overbooked appointment cancelled frees nothing (edge case; the cancel itself is A-04-05; written here against the repository); route matrix; isolation case.

Estimated hand-written lines: ~7,150 (re-estimated at A-04-01 checkpoint 3; see «From A-04-01»). Earlier estimate: (part 1 ~3,850, part 2 ~2,600; the booking write path and fixtures counted once).

## From A-04-01 (design slice, owner 2026-11-30)
- **Contract rows to deliver and prove** ([screen contract](../specs/scheduling/A-04-screen-contract.md)): «موعد جديد» / «نقل» rows of checkpoint 1 (free time with `earliest`, `nextFreeDate`, `includeTaken`, `overbookUsed` and `overbookLimit`; create with `slot_taken`, `outside_hours`, `shift_full`, `overbook_limit`, `appointment_id_taken`).
- **Spec criteria added:** 26 (409 `overbook_limit` past the cap), 31 (queue bookings take no room; quick registration fields), 32 (never a past start, `earliest`, `nextFreeDate`, `includeTaken` with `appointments.overbook`), 33 (source keys).
- **For A-04-05:** the free-time function also serves «نقل إلى أقرب وقت» (`nearest` per item, criterion 36); keep it callable per appointment.
- **Drawings:** `A04Book` and the SlotPicker sheet.
- Re-estimated (2026-11-30): ~7,150 lines (+~700: the overbook cap check and its concurrency test ~250, `earliest` and `nextFreeDate` ~200, `includeTaken` ~100, past starts in the zone ~150); part 1 ~4,250, part 2 ~2,900. Above the budget by the owner's choice.
- **Where the plan above differs from the contract, the contract wins** (reviewer, 2026-11-30): one route `GET /scheduling/free-time` answers slots, queue occurrences and `days[].shifts[]` with `overbookUsed` and `overbookLimit` (no `/appointments/free-slots` or `/appointments/queue-occurrences`); a queue booking sends `queue` (`shiftId`, `date`) and answers a nested `queue` (`number`, `expectedAt`, `shiftStart`, `shiftEnd`); a replayed create with the same id and body answers 200 with the stored appointment; an unavailable room or a type the doctor does not offer is 400 `validation_failed`; an overbook without the permission is 403 `forbidden`.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- Keep one writer of `appointment` (a repository) so part 2 and A-04-05 add their paths to it.
- A-05 numbers arrivals of the same queue; keep the counter keyed by occurrence so A-05 can reuse it.
- From A-04-02 (security review): `appointments.manage` exists and doctors hold it clinic-wide, so the guard alone lets a doctor book for any doctor; enforce "own calendar only" (OD-155) in the booking handlers. Branch holding: `PermissionCheck.branchesHolding(principal, 'appointments.manage')`. Times: `zone.ts` of the scheduling module.
- From A-04-03: read a doctor's shifts only through `shiftsOf(tx, memberId, branchId, zone, dates)` (the day resolver, `index.ts` of the scheduling module; ≤ 31 dates); each shift carries its wall-clock minutes, instants, mode, step or capacity and source. The overbooking cap is `schedule.overbook_limit` (0–10). "Own calendar" for booking: `reachOrNull()` of `schedule-access.ts` gives `own` for a doctor (`schedules.manage_own` without `schedules.manage`).
