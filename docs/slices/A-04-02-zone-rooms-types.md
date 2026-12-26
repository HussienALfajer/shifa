# A-04-02 Branch time zone, rooms and appointment types

Status: Done (#214, 2026-11-30) · Tier: T0 · Branch: `feat/A-04-02-zone-rooms-types`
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

## Built (2026-11-30)
- **Zone helper** `apps/api/src/modules/scheduling/zone.ts` (exported from the module's `index.ts`): `wallClockOf`, `instantOf` (a gap moves forward by its length, an overlap takes the earlier instant: Temporal's `compatible`), `dayBounds`, `todayIn` (injected clock), `offsetMinutes`, `addDays`; weekdays Saturday 0 to Friday 6 (OD-61). Intl only, no date library. Tested with `Asia/Damascus`, `Europe/Berlin` (gap and overlap) and `America/Santiago` (midnight gap, a 23-hour day).
- **Zone validation, decided at the plan's first step:** the API validates the name against the runtime's zone data (`isIanaTimeZone` in `@shifa/contracts`: `Intl.supportedValuesOf('timeZone')` plus `UTC`); the table checks only its shape (`branch_time_zone_check`: 1–64 characters, `Area/City` form). A CHECK against `pg_timezone_names` through an "immutable" wrapper would lie (the zone list changes with tzdata) and could disagree with the runtime that computes the times. Tests: `contracts/test/scheduling.test.ts`, `api/test/scheduling/branch-zone.test.ts`.
- **Validation reason:** `ValidationIssue` gains an optional `reason` (`ValidationIssueReason`, `time_zone` for now); a schema refinement names it in `params.reason` and the validation interceptor copies a catalogued key (A-04-03 adds its reasons there).
- **Contracts** `packages/contracts/src/scheduling.ts`: `IanaTimeZone`, `BookingColour` (eight keys), `RoomKind` (`room`, `chair`, `device`), `Room`, `RoomList` (`countsByBranch[]` of `branchId`, `active`, `archived`), `AppointmentType` (`doctorIds` null = all, `doctorNames`, `roomIds`, `roomNames`, `roomBranchIds` in the same order), `AppointmentTypeList` (`counts`), the requests, `StarterSet`; twelve routes. `Branch` gains `timeZone`, `updatedAt`; the branch create and edit take `timeZone`, the edit an optional `expectedUpdatedAt`. Error codes `name_taken` (with `existingName`), `types_exist`, `already_archived`, `not_archived`, `order_changed`, with Arabic messages.
- **Tokens** (criterion 21): primitives `color.calendar.<key>.{100,200,400,600,900}`, semantic `color.booking.<key>.{bg,fg,border}` light and dark, contrast pairs; `packages/tokens/test/booking.test.ts` checks text on fill ≥ 6.1 : 1 and edge on the surface ≥ 3 : 1 in both themes (lowest: teal light edge 3.64, indigo dark edge 4.26). The canvas block in `a04/a04.css` could not be read from this session; the values are computed here to the drawing's rules and hues and must be compared with the canvas when A-04-06 syncs the design system.
- **Database** (expand): `20261130163721_a04_zone_rooms_types` (`branch.time_zone` not null default `Asia/Damascus`, `branch.updated_by`, tables `room`, `appointment_type`, `appointment_type_doctor`, `appointment_type_room` with composite keys, ranges, folded-name unique indexes among active rows) and `20261130163722_a04_zone_rooms_types_policies` (ENABLE + FORCE RLS, tenant policies; no DELETE on rooms and types, no UPDATE on the links). Rollback: drop the policies and revoke; the tables and columns go with a contract migration. Classification, privileges and four isolation cases (direct and pooled).
- **API** module `scheduling`: `GET/POST /scheduling/rooms`, `PUT /scheduling/rooms/order`, `PATCH /scheduling/rooms/:id`, `…/archive`, `…/restore`; `GET/POST /scheduling/appointment-types`, `POST …/starter`, `PATCH …/:id`, `…/archive`, `…/restore`. Writes one at a time per clinic (transaction advisory lock), every write after the add checks `expectedUpdatedAt`. Branch edit: zone, `updatedBy`, `stale`. Audit: `scheduling.room.created|edited|archived|restored`, `scheduling.rooms.ordered` (moved count), `scheduling.type.created|edited|archived|restored`, `branch.time_zone_changed` (`from`, `to` zone keys); no names.
- **Permissions** (PLT-46): `scheduling.setup.manage` (owner) and `appointments.manage` (owner, doctor, receptionist, assistant). Matrix rows in `test/architecture/route-matrix.rows.ts` (moved out of `route-matrix.expected.ts`, which passed 400 lines).

### Contract changes forced during the build (reported to the owner)
1. `GET /scheduling/rooms` and `GET /scheduling/appointment-types` carry one route key, `appointments.manage`; `archived=true` needs `scheduling.setup.manage` (403 `forbidden`), and a member whose roles are all branch-scoped reads only those branches' rooms (403 `branch_not_held`). The owner and a support session hold both.
2. `countsByBranch` is a list of `{ branchId, active, archived }` (an object keyed by id makes an empty Dart class).
3. A type's rooms name their branch through `roomBranchIds[]`, parallel to `roomIds[]` and `roomNames[]` (the client names the branch from `GET /branches`; the API sends no composed text).
4. The room archive preview (`GET /scheduling/rooms/:id/archive-preview`) is left to A-04-05 with the other previews and counts (the row already marks it «preview A-04-05»).
5. The Dart client's size budget is raised to 640 files and 25,000 lines (A-04's remaining routes).

### Review (2026-11-30)
`reviewer` and `security-reviewer` on commit 06cb2f9. Fixed on the branch, with `apps/api/test/scheduling/review.test.ts` (9 tests):
- **Blocking (reviewer), also security L1:** the rooms list read the member's branches from every role, so an accountant clinic-wide who is a receptionist in one branch read every branch. Now `PermissionCheck.branchesHolding(principal, key)` counts only roles that grant `appointments.manage`; tests with two mixed-role members.
- **Blocking (reviewer):** contract errors without a test: a deactivated doctor and a doctor whose only doctor role is in an archived branch (400 `body.doctorIds`); 409 `stale` on room and type archive and restore. Tests added.
- **Blocking (reviewer):** the locked tests were not checkable against a first commit: the branch holds the slice in one commit, so the locked files' history is this file's "Locked test changes" list; each change there is setup or typecheck only.
- **Security L2:** the branch check now runs before the branch lookup (an unknown id and a branch not held both answer 403 `branch_not_held`); `countsByBranch` is limited to the held branches for booking roles. A type's room names stay clinic data (the A04Book row now says so).
- Non-blocking, fixed: a name whose folded form outgrows 60 characters (NFC expands some letters) answered 500, now 400 on `body.name`; a real reorder's `scheduling.rooms.ordered` row is asserted; current IANA aliases the runtime resolves (`Europe/Kyiv`, `Asia/Kolkata`, `America/Nuuk`) are accepted and a change of case refused; the A04Book row says `doctorIds` null = all and that a type may name an archived room.
- For A-04-04 (security reviewer): doctors hold `appointments.manage` clinic-wide; "own calendar only" (OD-155) must be enforced in the booking handlers.

## Locked test changes
- `apps/api/test/scheduling/rooms.test.ts`, `branch-zone.test.ts`: `beforeAll` lifts the clinic's branch limit (`openBranchLimit`, a super-admin override); the files add more branches than the plan's five. Setup only, no assertion changed.
- `packages/tokens/test/booking.test.ts`: `modes['dark']` instead of `modes.dark` (TypeScript `noPropertyAccessFromIndexSignature`). Typecheck only.

## Stopped at
Built, reviewed and green; PR open.

## Evidence
- `pnpm verify` on 4bc421d (cloud session, sandbox off, Docker running; the shallow clone has no merge base, so `verify` checked every package): `format`, `instructions`, `lint-root`, `scripts-test`, `file-length`, `pub-get`, `drift`, `typecheck+lint+test` (495 s, the API and database suites against PostgreSQL 18 and PgBouncer included), `e2e` (build) all PASS, "all green".
- Isolation suite: four new cases (`room`, `appointment_type`, `appointment_type_doctor`, `appointment_type_room`), direct and pooled, pass with the RLS presence and privileges tests (`@shifa/db`: isolation, architecture and privileges 140 tests).
- The scheduling API suite (six files under apps/api/test/scheduling) has 48 tests (zone 11 unit; rooms, types, branch zone, contract and access, review); route matrix, table access, support matrix, catalogue and OpenAPI tests updated and passing.
- Contract rows proven: «أنواع المواعيد» cards, starter sets, add and edit (`name_taken` with `existingName`, ranges, unknown colour, doctors and rooms), archive and restore (`already_archived`, `not_archived`, `name_taken`, `stale`); «الغرف والكراسي» list (`countsByBranch`, `typeNames`, archived), add and rename, order (`order_changed`), archive and restore; the branch zone on `GET /branches` and `PATCH /branches/:id` (`reason` `time_zone`, `stale`, audit); A04Book's types and rooms reads by booking roles.
- Reviewer and security reviewer findings: see "Review (2026-11-30)" above; every blocking finding fixed, nothing left for `docs/backlog.md`.

## Notes for the next session
- An archived room's future appointments are listed by A-04-05 («مواعيد تحتاج نقلاً»), not here.
