# A-05-09 Offline commands: one endpoint, remaps and conflicts

Status: Planned · Tier: T0 (offline sync, patient data, audit) · Branch: `feat/A-05-09-offline-commands-and-sync`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 22 (server side), 23–25, 27, 30 (offline batch) · Requirements: SCH-31 to SCH-34 · Decisions: ADR-0031, OD-170

After [A-05-08](A-05-08-change-counter-and-offline-pull.md); the server half of offline reception, on the spike S1 command handler's model.

## Goal
A device uploads its offline changes in order to one command endpoint; each is applied by the same services as online, replayed safely, and answered with its real ticket and file numbers (remaps) or a conflict, never dropped.

## Plan
1. **Contracts** — `POST /reception/commands` (batch ≤ 200; `Command { id, deviceId, type, payload, deviceTime }`; types: register chart (provisional file number), walk-in, arrive, next, skip, recall, move, emergency, no-show and undo, delay, ticket token minted offline); `CommandResult { id, status applied | conflict | refused, remaps, conflict code and Arabic message, serverTime }`.
2. **Database** (expand only) — `offline_command` (tenant, id, device, type, stored result, device time, received at): FORCE RLS, isolation case.
3. **API** — per command one transaction under `withTenant()`: stored result → replay; device id must match the session's (refused otherwise); applied through the A-05-02 to A-05-07 services; numbers and file numbers from the server counters in upload order; a target changed meanwhile (cancelled, already called, no-show set by the system) → conflict; a day after midnight applies to its own day; offline charts run A-03's duplicate check and list probable duplicates; offline ticket tokens confirmed; audit `reception.offline_synced` (count, remaps, conflicts).
4. **Scenarios** — the S1 server scenarios (`spikes/s1-offline/scenarios`) pointed at this endpoint for the server-side cases.

Tests written first: replay of a command and of a batch, two concurrent posts of one id; remaps of ticket and file numbers in upload order; each conflict kind; device binding; after-midnight case; two devices calling «التالي» for one doctor; duplicates listed; audit row; isolation case.
Estimated hand-written lines: ~4,600.

## From A-05-01
Rows: `POST /offline/commands` and the command table of the contract (types, payloads, online twins, remaps of ticket number, file number and public token, conflict codes; G9), duplicates flagged for the owner at sync (`duplicateOf`), 403 `device_mismatch`, 413 `batch_too_large`. Criteria 41, 42 (server side).
Names: the endpoint is `POST /offline/commands` (not `/reception/commands`); the command types include `reopen`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~4,600 + duplicate flags ~60 = **~4,650**, over the budget: checkpoint 1 the endpoint, replay and the queue commands; checkpoint 2 registration, remaps and conflicts.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —
