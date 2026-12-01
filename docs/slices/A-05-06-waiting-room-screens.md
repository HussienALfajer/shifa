# A-05-06 Waiting-room screens: pairing, device tokens and the screen read

Status: Planned · Tier: T0 (device tokens, a public read) · Branch: `feat/A-05-06-waiting-room-screens`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 17, 19, 29 (branch and screens), 30 (paired, revoked) · Requirements: SCH-29, VOX-14, VOX-19, VOX-20, VOX-24 visual parts · Decisions: ADR-0015, OD-167

After [A-05-05](A-05-05-realtime-centrifugo.md).

## Goal
The owner adds «شاشة» to a branch and pairs a TV box with its 6-digit code; the device's revocable token reads only that screen's numbers (in room, next three, delay, last 5 calls) over Centrifugo or by polling; reception sees each screen online, last seen and last call.

## Plan
1. **Contracts** — screens CRUD under `/queue/screens` (name, doctors or rooms shown), `POST /queue/screens/:id/revoke`; device side `POST /screen/pairing` (device asks for a code), `POST /screen/pairing/claim` (owner enters it), `GET /screen/state` (screen token), `POST /screen/realtime-token`; `ScreenStatus` on the board. The branch's ticket width and label are A-05-03's (settings cascade keys `queue.ticket_width`, `queue.ticket_label`).
2. **Database** (expand only) — `queue_screen` (tenant, branch, name, selection, token hash, revoked, last seen, last call), `screen_pairing` (code hash, expires 10 min, attempts ≤ 5, single use): FORCE RLS, isolation cases.
3. **API** — pairing and claim (rate limits, constant-time checks, attempts), token hashed at rest, revocable; screen reads under the screen's tenant and branch only, numbers and room labels only; screen channel tokens; last-seen heartbeat; audit `queue.screen_paired`, `queue.screen_revoked`.

Tests written first: pairing (expiry, 5 attempts, single use, wrong tenant), revoke ends reads and the channel; screen read leak test (no names, phones, file numbers, ids of charts); polling fallback answer; status fields; route matrix (`queue.setup.manage` owner only, support read); isolation cases; audit rows.
Estimated hand-written lines: ~3,500.

## From A-05-01
Rows: the screens strip in `GET /queue/today` (`screens[]`); «الشاشات» (list with `status`, `lastSeenAt`, `lastCall`, `deviceKind`; add, pair with 400 `code_invalid` and `attemptsLeft`, 410 `code_expired`, 423 `code_locked`; rename; revoke; test, I9); the TV's pairing codes and poll, `GET /screen/state` (`columns[]` with `waitingCount`, I23; `lastCalls[]`; `nextShift`), 401 `screen_revoked`, `GET /screen/realtime-token`; the add page prefilled from the TV's QR (I19). Criteria 37, 45, 47. Leak test: no name, phone, file number or appointment id in the screen read.
Names: the contract replaces `POST /screen/pairing` and `/screen/pairing/claim` with `POST /screen-devices/pairing-codes`, `POST /screen-devices/pairing-codes/poll` (the poll token in the body, the device token returned once) and `POST /queue/screens/:id/pair`; `GET /screen/realtime-token` (not `POST`). The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~3,500 + test flash ~90 + `deviceKind` ~30 + `waitingCount` ~20 + prefill ~30 = **~3,700**.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —
