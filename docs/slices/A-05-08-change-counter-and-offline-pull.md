# A-05-08 Change counter, today's snapshot pull and the keyed replay hash

Status: Done (#239, 2026-12-03) · Tier: T0 (patient data to a device, migration) · Branch: `claude/tender-hopper-9grw1k` (the cloud session's branch; planned as `feat/A-05-08-change-counter-and-offline-pull`)
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 21, 28 · Requirements: SCH-31 (download), A-03 backlog A-03-02 L3 · Decisions: ADR-0031

After [A-05-07](A-05-07-tickets-and-qr-page.md).

## Goal
A reception device downloads its branch's today (appointments, queues, ticket numbers, charts of today's patients, doctors, rooms, settings) as a snapshot plus changes since a commit-ordered counter, through `withTenant()`; the chart replay hash is keyed before offline registration replays late.

## Plan
1. **Contracts** — `GET /reception/snapshot` (branch, today) and `GET /reception/changes?since=` (rows and deletions with the new cursor; a cursor too old answers `resnapshot`); permission `reception.offline` (owner, receptionist, assistant).
2. **Database** — a commit-ordered change counter (per tenant sequence written by triggers on the queue and appointment tables and today's chart rows, with the visibility race of in-flight transactions handled, e.g. `pg_current_xact_id` / `pg_snapshot_xmin`); `patient.create_hash` re-keyed: HMAC with a server key (expand, backfill, contract in one migration plan; the key from configuration, never committed).
3. **API** — snapshot and changes limited to the branch and today, A-03-07 visibility predicate respected, no data of other branches; replay of registration still idempotent with the keyed hash.

Tests written first: a change committed after a later-numbered one is never skipped (concurrency); snapshot + changes equals a fresh snapshot; branch and tenant scoping, a doctor without the permission refused; keyed hash unit tests and replay still idempotent (28); isolation cases; payload size check for a busy day.
Estimated hand-written lines: ~3,200.

## From A-05-01
Rows: `GET /offline/snapshot` (cards, today's appointments and patients with `noShowCount`, doctors, rooms, types, settings, counters, `deviceId`) and `GET /offline/changes` with 410 `cursor_too_old`.
Names: the contract replaces `/reception/snapshot`, `/reception/changes`, `resnapshot` and `reception.offline` with `GET /offline/snapshot`, `GET /offline/changes`, 410 `cursor_too_old` and `queue.offline`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): unchanged: **~3,200**.

## Stopped at
Built: contracts, database, API, clients and fixtures; reviews run; PR open.

## What was built
- **Contracts** (`packages/contracts/src/offline.ts`): `GET /offline/snapshot?branchId=` → `OfflineSnapshot` (`cursor`, `timeZone`, `date`, `now`, `deviceId`, `cards` as `GET /queue/today`, `appointments` of every status today, `patients` (name, file number, phone, sex, age, `noShowCount`), `doctors`, `rooms`, `types`, `settings` (branch and per doctor), `counters` (next ticket number per occurrence)); `GET /offline/changes?branchId=&since=` → `OfflineChanges` (`cursor`, `now`, `changes[]` of `entity`/`id`/`op`/`data`, `more`); error code `cursor_too_old` (410) with its Arabic message. Rules: changes kept 36 h, at most 2,000 changed rows per answer (`more`).
- **Database**: `offline_counter` (one row per clinic: `value`, `pruned_through`) and `offline_change` (`seq`, entity, id, branch, day), both FORCE RLS on `current_tenant_id()`, privileges pinned (counter `SELECT/INSERT/UPDATE`, changes `SELECT/INSERT/DELETE`), isolation cases. Deferrable constraint triggers (`INITIALLY DEFERRED`) on `appointment`, `queue_occurrence`, `queue_entry`, `queue_call`, `queue_delay`, `queue_doctor_room` and `patient` run at COMMIT: they take the clinic's counter row with `INSERT … ON CONFLICT DO UPDATE` (held until the commit is visible) and number the transaction's changes. Numbers are therefore given in commit order; a reader reads the counter value first and then only rows up to it, so an in-flight transaction can never commit a number below a cursor already handed out (the visibility race). A rolled-back transaction leaves no gap.
- **API** (`queue` module): `OfflineService` and `OfflineController`, `@RequirePermission('queue.offline')`, refused to support sessions; reach as `queue.view` (A-03-07 visibility: a member sees only what their roles reach); the snapshot sweeps the day as `GET /queue/today`, prunes changes older than 36 h, and writes one audit row `queue.offline_snapshot` (counts only, target the branch, the device). The cursor `<date>.<branch>.<seq>` is opaque to the device; another day, branch or clinic, older than the pruned point, beyond the counter or malformed answers 410 `cursor_too_old`.
- **Keyed replay hash (criterion 28)**: `patient.create_hash` is now HMAC-SHA256 of the request under a key derived from `AUTH_HMAC_KEY` (label `shifa chart replay hash`, `ChartHashKey` in the identity module); registration and walk-in replay stay idempotent.

## Migrations
- `20261203153124_a05_chart_hash_keyed` (custom): retires every stored unkeyed hash with a random value (`NO FORCE` / `FORCE` around the update, user triggers off for it). The key lives in configuration only, so the database cannot rekey; see changes from the plan. Rollback: none needed — old hashes cannot be restored and are not needed.
- `20261203153550_a05_offline_changes` (generated): the two tables. Expand only.
- `20261203153552_a05_offline_changes_policies` (custom): RLS, grants, the helper functions and the constraint triggers. Rollback: drop the triggers and functions, then the tables.

## Changes from the plan
1. **Names** from the contract (A-05-01): `/offline/snapshot`, `/offline/changes`, 410 `cursor_too_old`, `queue.offline`.
2. **Hash: retire, not rekey.** The plan said expand, backfill, contract. The key is never in the database, so old hashes cannot be recomputed; they are replaced with random values in one migration. Effect: a registration sent before the release and replayed after it answers 409 `patient_id_taken` instead of the stored chart. Offline registration starts in A-05-09, so no device holds such a replay today. Reported to the owner.
3. **Doctor change keyed by the doctor.** A card or counter change is `entity: 'doctor'`, `id` = the member, `data` = their card (null: none today) and counters, so one change replaces what the device shows for that doctor. Contract row "Changes since" unchanged (`entity`, `id`, `op`, `data`).
4. **Doctors, rooms, types and settings** change through a fresh snapshot only (the device takes one at each start and on 410); backlog item for change rows.
5. **Time alone is no change**: a card turning live, expected times; the device works them out and every snapshot holds them anew.
6. **A deleted appointment** may name an id outside the member's reach (an appointment that left it); only the id is sent, never data. Chart deletes are sent only for charts the member may see, and doctor entries only for their own card when they reach their own queue (security review N2).
9. **Follows what a write leaves** (review 1–3): a booking given to another doctor also notes the doctor it left (same commit); a no-show set or cleared, and an appointment moved to another chart, note the chart (any branch's devices update its no-show count); a chart archived or merged away is sent as a `delete`.
10. **Audit**: the snapshot row also names the device; a changes answer that brings charts writes `queue.offline_changes` (the branch, how many charts, the device; never a name or phone) (security review N1, N4). Changes older than 36 h are pruned on both routes (N5). The cursor is read after the access check, so 410 means access passed (review 5).
7. **One wire object for a change**: the Dart generator models no `oneOf`, so `OfflineChange` is one object whose `data` is any of the three shapes; a refinement ties `data` to `entity` and `op`, and TypeScript still sees the typed union.
11. **Queue test clock** (CI on this PR): `apps/api/test/queue/support.ts` started the test day at 05:xx local, so a run started in an hour's first five minutes passed the sessions' 12-hour absolute limit at the 17:05 move (`session_expired`, `absolute`); it now starts at 06:xx (latest move 17:05, at most 11 h 05 min later).
8. **Route matrix** gains `410` as an expected answer (access passed, the never-given cursor reached its own rule).

## Locked test changes
- `apps/api/test/offline/snapshot.test.ts`: the doctor, accountant and assistant are created in `beforeAll` before the clock moves (members created after the move were invisible to the harness's clock); no assertion changed (OD-148).
- `apps/api/test/offline/snapshot.test.ts`: the audit row's `data` also holds `deviceId` (security review N4, confirmed finding).
- `apps/api/test/patients/chart-hash.test.ts`: the chart's phone `0944000417` replaced by the synthetic-shaped `0940012345` (security review B1; the `no-real-phones` scan refused it). No assertion changed.
- `apps/api/test/offline/changes.test.ts`: the refused doctor is created before the clock moves, for the same reason; no assertion changed (OD-148).

## Evidence
- `pnpm verify` (affected): all green on 8efa4c0 and again after the review fixes (format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test, e2e). CI runs `verify (full)`.
- Docker suites run in this session: `@shifa/db` 73 files / 913 tests before the reviews; after the fixes `test/offline-changes.test.ts`, `test/privileges.test.ts`, `test/isolation` 6 files / 143 tests. API: `test/offline` (snapshot, changes, busy day, follow-ups), chart hash and replay, `test/architecture`: 11 files / 48 tests. Contracts 509 tests; TS client fixtures 239; Dart `fixtures_test.dart` all passed (the `OfflineChanges` fixture decodes and round-trips).
- `node scripts/check-drift.mjs --full --fix`: openapi, api-client-ts, api-client-dart, i18n regenerated, then all CLEAN.
- Reviewer: no blocking findings; 1, 2, 3, 5 fixed; 4, 6–8 in the backlog or below. Security reviewer: B1 (real-format phones in fixtures and tests) fixed; N1, N2, N4, N5 fixed; N3, N6, N7 in the backlog.
