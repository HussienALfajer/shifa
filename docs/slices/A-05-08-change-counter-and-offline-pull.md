# A-05-08 Change counter, today's snapshot pull and the keyed replay hash

Status: Planned · Tier: T0 (patient data to a device, migration) · Branch: `feat/A-05-08-change-counter-and-offline-pull`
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
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —
