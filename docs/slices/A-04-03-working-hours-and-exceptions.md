# A-04-03 Working hours and exceptions: the week, leave, extra shifts, closures and the day resolver

Status: Planned · Tier: T0 · Branch: `feat/A-04-03-working-hours-and-exceptions`
Spec: [A-04](../specs/scheduling/A-04-appointments.md) criteria 4, 5 (the effective date; the listing is A-04-05), 6, 7, 20 (schedule changed, exception created and removed); edge cases on DST and midnight · Requirements: SCH-01, SCH-02, SCH-09 · Decisions: OD-151, OD-152, OD-153, OD-154

After [A-04-02](A-04-02-zone-rooms-types.md) (serialised schema). Two planned slices merged by the owner (2026-11-30), above the ~4,000-line budget by the owner's choice (ADR-0032: CI warns, never fails); each part ends at a checkpoint with its tests green.
Contract: delivers the rows of the A-04 screen contract that name this slice, each proven by a contract test.

## Goal
The owner or reception sets any doctor's week per branch, and a doctor their own: several shifts a day, each «بالوقت» with the doctor × branch step or «بأرقام الدور» with a capacity, taking effect from a chosen date, never overlapping the doctor's shifts in another branch. Doctor leave, extra shifts and branch closures override the week, and one pure function answers "which shifts does this doctor work in this branch on these dates" for every later slice: free time, queue occurrences, booking checks and «مواعيد تحتاج نقلاً».

## Plan
### Part 1 — the working week (checkpoint 1)
1. **Contracts** — `ShiftMode` (`slots | queue`), `WeeklyShift` (weekday 0–6, `start`, `end` as `HH:mm` up to `24:00`, mode, `capacity` 1–300 for queue), `SlotStep` (5, 10, 15, 20, 30), `Schedule` (doctor, branch, step, current week, upcoming weeks with `effectiveFrom`), `SetWeekRequest` (shifts, `effectiveFrom` default today in the branch zone, `expectedUpdatedAt`); codes `shift_overlap` (with the other branch's id and name), `shifts_overlap_same_day`, `not_a_doctor`, `stale`.
2. **Database** (expand only)
   - `schedule` (tenant_id, id, doctor member, branch, step_min, archived_at; unique `(tenant_id, doctor, branch)`); `schedule_week` (schedule, `effective_from date`; unique per schedule and date); `schedule_shift` (week, weekday, start_min, end_min ≤ 1440, mode, capacity; CHECK mode ↔ capacity). FORCE RLS, isolation cases, classification.
   - Overlap within a day: exclusion constraint on `(week_id, weekday, int4range)`; across branches: checked in the service under `pg_advisory_xact_lock` on (tenant, doctor) against every week in effect on or after the new date (a constraint cannot see effective dates).
   - Generator: schedules for the synthetic doctors (both modes, two branches).
3. **API** (`modules/scheduling`)
   - Permissions `schedules.manage` (owner, receptionist; support read) and `schedules.manage_own` (owner, doctor), a branch-scoped role only in its branches.
   - `GET /scheduling/schedules?branchId=` (doctors with their schedule or none), `GET /scheduling/schedules/:doctorId/:branchId`, `PUT …/week` (new week from `effectiveFrom`; replaces a not-yet-effective week on the same date), `PATCH …` (step), `GET /me/schedules` for a doctor's own.
   - A doctor removed from a branch or deactivated: their schedule archived (hook into the A-01 member and role writes); the appointments are listed by A-04-05.
   - Audit `schedule.changed` (doctor, branch, effective date; no times needed).
4. **Web, Flutter** — none (A-04-08).
5. **End-to-end** — none.

Tests written first: several shifts a day, same-day overlap refused (4); `shift_overlap` across two branches on one weekday, and none across weekdays or before the other week's effective date (4); step values and default 15, capacity range, `24:00` end (4); a week from a future date keeps today's week until then, a second week on the same date replaces it (5); doctor edits own, not another's; reception every doctor; branch-scoped role only its branches; support read (7, route matrix); archived on removal from the branch; audit row (20); isolation cases for the three tables.

### Part 2 — exceptions and the day resolver (checkpoint 2)
1. **Contracts** — `ScheduleException` as a union: `leave` (doctor, from date to date, or one date with a time range), `extra_shift` (doctor, branch, date, start, end, mode, step or capacity), `closure` (branch, from to, reason ≤ 80); create and remove requests; `ResolvedShift` (doctor, branch, date, start and end instants, mode, step or capacity, source `week | extra`); code `exception_overlap` (two extra shifts of one doctor at the same time, or an extra shift over the doctor's shift in another branch → `shift_overlap`).
2. **Database** (expand only) — `schedule_exception` (tenant_id, id, kind, doctor nullable for closures, branch nullable for leave, date range, time range, mode, step, capacity, reason, created by and at, removed_at; CHECKs per kind). FORCE RLS, isolation case, classification. Removal is a soft remove (audit and A-04-05 need the history).
3. **API**
   - `resolveShifts({ week rows, exceptions, zone, dates })` in `modules/scheduling/resolve.ts`, pure: weekly shifts in effect on each date, minus leave (whole day or the overlapping part) and closures, plus extra shifts unless leave or a closure covers them; wall clock → instants in the branch zone (a DST gap moves a start to the first valid instant, an overlap takes the earlier); shifts end no later than 24:00.
   - Routes: `GET /scheduling/exceptions?branchId=&from=&to=`, `POST /scheduling/exceptions`, `DELETE /scheduling/exceptions/:id` (soft); `GET /scheduling/shifts?doctorId=&branchId=&from=&to=` (resolved shifts, ≤ 31 days; used by the calendar's shading and the hours screen).
   - Permissions as part 1: closures with `schedules.manage` only; a doctor's own leave and extra shifts with `schedules.manage_own`.
   - Audit `schedule.exception_created`, `schedule.exception_removed` (kind, dates; no reason text).
   - Generator: a leave, an extra shift and a closure in the synthetic week.
4. **Web, Flutter** — none (A-04-08).
5. **End-to-end** — none.

Tests written first: resolver unit tests — several shifts a day, whole-day leave, leave over part of a shift, closure over all doctors, extra shift added, leave and closure win over an extra shift, a week change inside the range, a zone with a DST gap and overlap, 24:00 end, 31-day cap (6, edge cases); API tests of each kind, precedence through `GET /scheduling/shifts`, who may create and remove (7, route matrix), soft removal and audit (20); isolation case; leak test (no reason text in audit).

Estimated hand-written lines: ~7,300 (re-estimated at A-04-01 checkpoint 3; see «From A-04-01»). Earlier estimate: (part 1 ~3,450, part 2 ~2,950; shared contracts, permissions and fixtures counted once).

## From A-04-01 (design slice, owner 2026-11-30)
- **Contract rows to deliver and prove** ([screen contract](../specs/scheduling/A-04-screen-contract.md)): «أوقات العمل» (doctor list with `status`, `weeklyMinutes`, `pendingFrom`; a doctor's week with `current`, `pending`, `temporary`, `otherBranches[]`, `overbookLimit`; save with `invalid_shift` reasons and `shift_overlap` details; cancel the pending change), «الإجازات والاستثناءات» (list with `when`, filters, `inactive`; add, edit, remove with `exception_overlap`, `exception_past`, reason keys). The affected-bookings previews are A-04-05's rows.
- **Spec criteria added:** 25–30 (settings tabs and own pages, the overbook cap per doctor × branch 0–10 default 2, one pending change, the temporary week with `effectiveUntil` resolved by the day resolver, validation reasons, other branches' shifts, exception shapes and reasons).
- **Drawings:** `A04Hours`, `A04Exceptions`, the WeekStrip sheet.
- Re-estimated (2026-11-30): ~7,300 lines (+~1,000: `effectiveUntil` in the resolver and its tests ~300, the pending change ~200, the overbook cap on the schedule ~100, `otherBranches[]` ~100, exception overlap, past and reason keys ~300; the impact counts moved to A-04-05, −~100); part 1 ~3,950, part 2 ~3,350. Above the budget by the owner's choice (eight slices kept, 2026-11-30).
- **Where the plan above differs from the contract, the contract wins** (reviewer, 2026-11-30): `ShiftMode` is `slot | queue`; a same-day overlap is 400 `validation_failed` with `reason` `overlap_same_day` (not `shifts_overlap_same_day`); routes `GET` and `PUT /scheduling/schedules/:memberId?branchId=` with the step and the cap in the `PUT` body, one route for everyone (`schedules.manage`, or `schedules.manage_own` for one's own `memberId`; no `/me/schedules`); `GET /scheduling/schedules?branchId=` and the booking's `GET /scheduling/doctors?branchId=` are delivered here; `PATCH /scheduling/exceptions/:id` is added; `exception_overlap` refuses two leaves, or two extra shifts, of one doctor overlapping. `affectedCount`, `movedToNeedsMoving` and `returnedFromNeedsMoving` are A-04-05's: this slice ships the routes without them.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- The day resolver that turns weeks and exceptions into a date's shifts is part 2; keep the week tables free of derived rows.
- The "affected bookings" counts on the exception and week screens need appointments; they arrive with A-04-05.
