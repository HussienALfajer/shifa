# A-05-06 Waiting-room screens: pairing, device tokens and the screen read

Status: In review (built 2026-12-02) · Tier: T0 (device tokens, a public read) · Branch: `feat/A-05-06-waiting-room-screens` (built on the cloud session's branch `ccr-d297e86b-x8vscl`)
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

## Decisions made at build start (technical; for the reviewers)
A TV has no session and no clinic, so the screen routes are `@Public()` and the credential is checked in the handler. These choices keep every clinic read behind a verified credential:
- **The device token is signed and names its clinic and screen**: `v1.<tenantId>.<screenId>.<secret>.<mac>`. The MAC is HMAC-SHA256 under a key derived from `AUTH_HMAC_KEY` (label `shifa screen device token`). The API checks the MAC first, with no database access. Only a token the API minted opens a scope, through `deviceScope()`, the documented exception beside `linkScope()`. In that clinic the screen row must hold SHA-256(`secret`) (compared in constant time) and must not be revoked, else 401 `screen_revoked`. A re-pair replaces the hash, so the old TV's token stops working.
- **Pairing codes are clinic-less** (`screen_pairing`, classified `system`, reached by `shifa_auth` only through the identity module's `ScreenPairings`, like `auth_throttle`). A row holds an HMAC of the code, the SHA-256 of the poll token, an HMAC of the IP, the device kind, times, attempts and, once the owner pairs it, the device token sealed with AES-256-GCM under a second derived key (AAD the row id). It holds no clinic or screen id. The first poll after pairing opens the seal, returns the token once and wipes it. Rows are deleted 1 h after expiry.
- **Attempts**: wrong codes count on the screen (`pair_failures` in a 10-minute window). After 5 the screen answers 423 `code_locked` until the window ends, and 400 `code_invalid` names `attemptsLeft`. A clinic also gets at most 20 wrong codes across its screens per window (423), so making many screens buys no guesses. 410 `code_expired` when the code matches a row past its 10 minutes. A used code no longer matches (single use).
- **Rate limit of new codes**: 10 per IP (HMAC, IPv6 by /64 as sign-in) per 15 minutes, counted on the pairing rows themselves; then 429 `rate_limited`.
- **Status**: every screen read records `lastSeenAt` and whether the TV holds a live socket (`GET /screen/state?live=true`; a live TV reads at least every 60 s as a heartbeat). `online` when last seen ≤ 90 s ago live, `polling` when ≤ 90 s ago without a socket, else `offline`; `unpaired` before the first pairing. `lastCall` is the screen's newest call not undone, of the doctors or rooms it shows, computed at read time (no stored copy to go stale).
- **Signals**: every queue change of a branch writes `{ kind: "screen", version }` to each paired screen of the branch (`version` the occurrence's; the TV refetches on any). Every call or recall also writes `{ kind: "call", callId }`; screens CRUD writes `{ kind: "screens", version }` on the staff channel. Revoke also asks Centrifugo to disconnect the screen's connections (`sub` = `screen:<id>`), best effort after commit. Tokens last 5 minutes either way.
- **Columns**: `showBy: doctor` gives one column per chosen doctor, labelled with the doctor's name. `showBy: room` gives one column per chosen room, labelled with the room's name, showing the doctor whose room it is today (pickRoom of A-05-04). `doctorName` appears only when the branch's ticket label is `doctor_and_room`. A room with nobody today is an `ended` column with no numbers.

## Locked test changes
- `apps/api/test/queue/screen-state.test.ts`: the branch-label save sent `expectedUpdatedAt: null`, but the test's own earlier save of the doctor's room had already given the branch an `updatedAt`, so 409 `stale` was the right answer. The test now reads the settings' `updatedAt` first. No assertion changed.
- `apps/api/test/realtime/screen-token.test.ts`: the app is built with `relay: true`, as the latency test does. Without it the relay never runs in tests (A-05-05), so nothing could reach Centrifugo. No assertion changed.

## Stopped at
Checkpoint 1 (contracts, tables) committed. API built: screens routes, pairing on the auth path, the device read, screen signals and channel token; the new tests pass. Next: `verify`, the reviewers, the PR.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —
