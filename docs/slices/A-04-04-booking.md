# A-04-04 Booking: slots without double booking, queue numbers and overbooking

Status: In review · Tier: T0 · Branch: `claude/dazzling-meitner-etw9a1` (the cloud session's branch; the plan named `feat/A-04-04-booking`)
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

## Built (2026-11-30)
Parts 1 and 2 were built in one pass: the queue and overbook paths share the booking's write path, so one set of locked tests covered both (checkpoints below are the green test runs, not separate commits).
- **Contracts** `packages/contracts/src/appointments.ts`: `AppointmentSource` (`phone`, `in_person`), `AppointmentStatus` (`booked`, `confirmed`, `cancelled`), `AppointmentCard` (the screen contract's shape: doctor, patient, type, room, `start`/`end`, `queue` with `number`, `expectedAt`, `shiftStart`, `shiftEnd`, `overbooked`, `source`, `updatedAt`), `CreateAppointmentRequest` (`start` or `queue` `{ date, shiftId }`, `roomId`, `note` ≤ 200, `source`, `overbook`), `FreeTimeQuery`, `FreeTime` (`days[]` with `shifts[]`, `slots[]`, `queues[]`; `nextFreeDate`, `earliest`); routes `GET /scheduling/free-time` and `POST /appointments`. Error codes `slot_taken`, `outside_hours`, `shift_full`, `overbook_limit`, `appointment_id_taken`; validation reasons `past`, `not_offered`, `room_not_of_type`.
- **Database** (expand): `20261130204924_a04_appointments` (`appointment` keyed `(tenant_id, id)` with the client's id, the chart, doctor, branch, type, room keys; `starts_at`, `ends_at`, `buffer_until`; status, source, note ≤ 200, `overbooked`; queue fields set together with `queue_expected_at`, a queue booking takes no room; unique queue number per occurrence; `appointment_event`; `appointment_queue_counter` unique per doctor × branch × date × shift start) and `20261130204925_a04_appointments_policies` (ENABLE + FORCE RLS and the tenant policy on the three tables; `appointment` without DELETE, `appointment_event` SELECT/INSERT only, the counter without DELETE; the exclusion constraints `appointment_doctor_excl` and `appointment_room_excl` on `tstzrange(starts_at, buffer_until)` for active, not overbooked slot bookings, any branch; `patient_merged_child_guard` on `appointment`). Rollback: drop the trigger, the constraints and the policies, disable RLS and revoke; the tables go with a contract migration. Classification (`appointment_event` append-only), privileges, three isolation cases (direct and pooled).
- **API** (`modules/appointments`, new): `free-time.ts` (pure: `slotStarts`, `slotShiftAt`, `expectedAt`), `free-time.service.ts`, `booking.service.ts`, `appointment-store.ts` (the one writer: insert with its history and audit rows, busy ranges, overbook counts, the queue counter, cards), `booking-access.ts` (whose calendar: `bookingReach` and `assertCalendar`, for A-04-05 too). The scheduling module exports `booking-facts.ts` (branch zone, a type as booking sees it with its rooms in order, the doctor's cap, names, the doctor's lock); the patients module exports `chartToBook`, `bookedCharts`, `isActiveDoctor`, `joinTreatingDoctor` (insert … on conflict do nothing, one `patient.doctors_changed` row) and a merge step for `appointment_patient_fk` (the other chart's appointments move to the kept chart).
- **Permissions**: `appointments.overbook`, sensitive, granted to the owner and the doctor (switchable per member). `PermissionCheck.rolesGranting()` gives the roles that grant a key in a branch: only the doctor role there → own calendar (another doctor's id answers 404, OD-155).
- **Booking rules**: replay by id first (same body by the same member → the stored card; else 409 `appointment_id_taken`); a concurrent save of the same id answers as its replay. A slot start must lie on a slot shift's step and fit with the buffer (409 `outside_hours`), never past (400 `past`); the room is the first free one of the type in the rooms' order, or the one sent (400 `room_not_of_type`); an exclusion violation is 409 `slot_taken`. A queue booking takes the counter's next number in its transaction (409 `shift_full` past capacity; a refused booking rolls the number back, a cancelled one never gives it back). An overbook is tried as a normal booking first (a savepoint); only a conflict or a full shift makes it overbooked, counted against the doctor's cap for that shift occurrence under the doctor's lock (409 `overbook_limit`). Audit `appointment.created` (`overbooked`, `source`, `queueNumber`), history `created` with the same codes; never the note.
- **Generator** `packages/testing/src/synthetic/appointments.ts` (`syntheticAppointments(dataset, hours, today)`): a week of slot and queue bookings inside the synthetic hours, none overlapping, none on leave or closure dates; the dataset's golden hash is unchanged.

### Contract changes forced during the build (reported to the owner)
1. A replay of the same id and body answers **201** (not 200) with the stored appointment: Nest sets one success status per route and the platform has no per-answer status; the chart registration's replay (A-03-02) does the same. The screen contract's save row is updated.
2. `shiftId` is the shift's wall-clock start `HH:mm` on its date (shifts of one doctor in a branch never overlap on a date, and a resolved shift has no stored id: a leave can split a weekly shift).
3. A past start answers 400 `validation_failed` with reason `past` (the contract named no code); a queue booking with a room answers 400 on `body.roomId`; a type not found, archived or not offered answers 400 `not_offered` on `typeId` (free time and booking alike).
4. A doctor who is not an active doctor member answers 400 `doctor_not_member` (the treating-doctor rule of A-03-04).
5. An overbook of a free slot, or of a queue shift with numbers left, books normally (`overbooked: false`) and uses none of the cap.
6. `nextFreeDate` is given only when no date asked holds a free start (a free slot or an open queue occurrence); `earliest` counts slot starts only.
7. `appointments.view` is not added yet: no route of this slice reads with it; A-04-05's calendar reads add it.

## Locked test changes
- `apps/api/test/appointments/free-time-api.test.ts` («parses with the contract…»): the assertion that the answer holds no `taken":` text was wrong by the contract, whose queue occurrences carry a `taken` count; it now asserts that no slot carries `taken` without `includeTaken`.
- `apps/api/test/appointments/queue-overbook.test.ts` (setup only): the file adds more doctors than the plan's 10 practitioners, so its `beforeAll` lifts `limits.practitioners` (helper `openPractitionerLimit`); no assertion changed.

## Stopped at
Built and green (both parts); review next.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- Keep one writer of `appointment` (a repository) so part 2 and A-04-05 add their paths to it.
- A-05 numbers arrivals of the same queue; keep the counter keyed by occurrence so A-05 can reuse it.
- From A-04-02 (security review): `appointments.manage` exists and doctors hold it clinic-wide, so the guard alone lets a doctor book for any doctor; enforce "own calendar only" (OD-155) in the booking handlers. Branch holding: `PermissionCheck.branchesHolding(principal, 'appointments.manage')`. Times: `zone.ts` of the scheduling module.
- From A-04-03: read a doctor's shifts only through `shiftsOf(tx, memberId, branchId, zone, dates)` (the day resolver, `index.ts` of the scheduling module; ≤ 31 dates); each shift carries its wall-clock minutes, instants, mode, step or capacity and source. The overbooking cap is `schedule.overbook_limit` (0–10). "Own calendar" for booking: `reachOrNull()` of `schedule-access.ts` gives `own` for a doctor (`schedules.manage_own` without `schedules.manage`).
