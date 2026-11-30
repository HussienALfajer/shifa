# A-04-02 Branch time zone, rooms and appointment types

Status: Planned · Tier: T0 · Branch: `feat/A-04-02-zone-rooms-types`
Spec: [A-04](../specs/scheduling/A-04-appointments.md) criteria 1, 2, 3, 20 (type, room and zone events) · Requirements: PLT-04, SCH-05 (without the price link, A-06), SCH-06, PLT-47 · Decisions: ADR-0004, ADR-0014, ADR-0031, OD-62, OD-150

First API slice of A-04, after the design slice [A-04-01](A-04-01-design-and-screen-contract.md) is approved. Schema changes of A-04 are serialised: A-04-02 → 03 → 04 → 05.
Contract: delivers the rows of the A-04 screen contract that name this slice, each proven by a contract test (ADR-0047); a change forced during the build updates the row and its drawing and is reported to the owner.

## Goal
The owner sets each branch's time zone, keeps the branch's rooms, chairs and devices, and the clinic's appointment types with duration, buffer, colour, doctors and rooms. Every later A-04 slice reads times through the zone helper built here.

## Plan
1. **Contracts** — `IanaTimeZone` (a zone the runtime knows), `branch.timeZone` on the branch form and summary; `RoomKind` (`room | dental_chair | device`), `Room`, `CreateRoomRequest`, `UpdateRoomRequest` (`expectedUpdatedAt`); `BookingColour` (the fixed palette's keys, tokens in the design system), `AppointmentType` (Arabic name, `durationMin` 5–240, `bufferMin` 0–60, colour, `doctorIds` (empty = all), `roomIds`), create and update requests; codes `room_name_taken`, `type_name_taken`, `stale`.
2. **Database** (`/db-migration`, `/rls-policy`; expand only)
   - `branch.time_zone text not null default 'Asia/Damascus'` with a CHECK against `pg_timezone_names` through an immutable wrapper, or validated in the API only (decided in the plan's first step, with a test either way).
   - `room` (tenant_id, id, branch_id `(tenant_id, branch_id)` FK, name, name_key (folded), kind, sort_order, archived_at, created/updated by and at): unique `(tenant_id, branch_id, name_key)`; `appointment_type` (tenant_id, id, name, name_key, duration_min, buffer_min, colour, archived_at, …): unique `(tenant_id, name_key)`; `appointment_type_doctor` and `appointment_type_room` (composite FKs). ENABLE + FORCE RLS, classification entries, isolation cases direct and pooled; CHECK on every range and length; no DELETE grant on `room` and `appointment_type`.
3. **API** (`modules/scheduling`, new; `/add-endpoint` for each route)
   - `packages/contracts` or `apps/api/src/modules/scheduling/zone.ts`: wall-clock date and time of a zone ↔ instant (`Temporal` or the pinned date library), day start and end in a zone, DST gap and overlap rules; injected `Clock`.
   - Permission `scheduling.setup.manage` (owner; support read); branch zone through `branches.manage` on the existing `PATCH /branches/:id`.
   - Routes: `GET/POST /scheduling/rooms`, `PATCH /scheduling/rooms/:id`, `/archive`, `/restore`; the same for `/scheduling/types`; the type's doctors limited to the clinic's doctor members, its rooms to active rooms.
   - Audit: `scheduling.room.created|edited|archived|restored`, `scheduling.type.created|edited|archived|restored`, `branch.time_zone_changed` (keys only).
4. **Web, Flutter** — none (UI code slice A-04-08).
5. **End-to-end** — none; API tests only.

Tests written first: zone helper (Damascus, a zone with a DST gap and overlap, day bounds) (1); default zone on new and existing branches, invalid zone 400, audit (1, 20); room name unique after folding per branch, kinds, order, archive and restore, never deleted (2); type ranges, folded uniqueness, doctor and room limits, archive keeps the row (3); route matrix for `scheduling.setup.manage` and the zone, support read-only; isolation cases for the four tables; leak test (no names in audit).
Estimated hand-written lines: ~3,900 (re-estimated at A-04-01 checkpoint 3; see «From A-04-01»). Earlier estimate: (contracts ~350, database ~450, zone helper ~300, API ~900, tests ~1,400).

## From A-04-01 (design slice, owner 2026-11-30)
- **Contract rows to deliver and prove** ([screen contract](../specs/scheduling/A-04-screen-contract.md)): «أنواع المواعيد» (cards, starter sets, add and edit, archive and restore), «الغرف والكراسي» (list with `countsByBranch`, add and rename, `PUT /scheduling/rooms/order`, archive and restore), the branch time zone (`timeZone` on `GET /branches` and `PATCH /branches/:id`). The previews (type limits, room archive, zone change) are A-04-05's rows.
- **Spec criteria added:** 21 (the booking palette as eight keys; add the `shifa-color-booking-<key>-bg`, `-fg`, `-border` tokens, light and dark, to `packages/tokens` from the marked block in the canvas's `a04/a04.css`, with the contrast test), 22 (zone field data), 23 (rooms order, today count, required-by types), 24 (use count and last use, starter sets per specialty, 409 `types_exist`).
- **Drawings:** `A04Types`, `A04Rooms`, `A04BranchZone` on the "Proposals" page.
- Re-estimated (2026-11-30): ~3,900 lines (+~500: tokens and their test ~150, starter sets ~150, room order ~150, `Branch.updatedAt` and `stale` ~50; the counts moved to A-04-05).
- **Where the plan above differs from the contract, the contract wins** (reviewer, 2026-11-30): `RoomKind` is `room | chair | device`; a folded duplicate answers 409 `name_taken` with `existingName` (not `room_name_taken`, `type_name_taken`); fields `durationMinutes`, `bufferMinutes`; routes `/scheduling/appointment-types` and `/scheduling/rooms?branchId=` (booking reads the same routes with `appointments.manage`); an invalid zone is 400 `validation_failed` (`reason` `time_zone`); `Branch` gains `updatedAt` and `PATCH /branches/:id` an optional `expectedUpdatedAt` with 409 `stale` (the A-01b form sends it). The counts that read appointments (`usedCount`, `lastUsedAt`, `futureCount`, `todayCount`, `movedToNeedsMoving`) are A-04-05's: this slice ships the routes without them.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- An archived room's future appointments are listed by A-04-05 («مواعيد تحتاج نقلاً»), not here.
