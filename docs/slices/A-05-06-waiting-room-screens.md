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

## Review (reviewer and security reviewer, 2026-12-02)
- **B1 / security 1 (blocking, fixed): parallel guesses got past the attempt limits, and a success wiped the count.** Pairing is now one tenant transaction: an advisory lock per clinic, the screen locked, both limits checked, and the attempt counted as wrong *before* the code is checked on the auth path. The count is given back only when the code was right, so a success no longer resets it. `test/queue/screens-review.test.ts`: ten parallel wrong codes give four 400s and six 423s, with five failures kept; a right code keeps the three wrong ones before it. Wrong and expired codes are logged with the screen's id (never the code).
- **Security 2 (fixed)**: `deviceScope` is fenced in `test/architecture/tenant-access.test.ts` (only `queue/screen-device.service.ts`, red case included); the scope docs name it.
- **Security 3 (fixed in part)**: a spent code's value is freed (its HMAC replaced), an expired code's value can be issued again, IPv6 counts by /48 (`networkOf`), and at most 20,000 unpaired codes are live across the platform (2% of the space; then 429). So a typed code hits a stranger's live code at most 1 time in 50, even under a full attack. **Eight digits** would cut that a hundredfold, but the spec says six: owner's question (report).
- **Review 4 (fixed)**: the token is minted from the screen id as stored, so a path in upper case still pairs a working TV.
- **Review 5 (fixed in the contract)**: the pair answer says `offline` until the TV's first read; the contract row now says so, and that 423 counts per screen and per clinic.
- **Review 6 / security note (fixed)**: re-pairing also ends the old TV's socket.
- **Review 9 (fixed)**: the `screens` signal's version is `updatedAt` in milliseconds (it always moves on).
- **Review 10 (fixed)**: the list and the strip run their queries one after another.
- **Review 12 (fixed)**: `nextShift` looks at every later occurrence of today of the doctors shown, not only the card's.
- **Review 8 (fixed)**: the other-branch signal case now has a paired screen in a second branch (`screens-review.test.ts`).
- **Security note (fixed)**: the log redact list covers `screenToken`, `deviceToken` and `pollToken`.
- **Review 2 (process, not fixable after the fact)**: the four locked tests were written first, linted, and run red (18 failures, every route answering 404) before any route was wired. But they were committed with the code (12e9faa), not alone, so their first locked text cannot be shown from history. The two locked-test changes below are setup only: the diff of `screen-state.test.ts` adds a settings read, and the diff of `screen-token.test.ts` adds `relay: true`.
- Left in `docs/backlog.md` "From A-05-06": the per-IP limit behind a proxy, suspended clinics' TVs, the board builder reading charts, a revoke racing a pair, the channel token after a revoke, and the `today-concurrency` flake.

## Locked test changes
- `apps/api/test/queue/screen-state.test.ts`: the branch-label save sent `expectedUpdatedAt: null`, but the test's own earlier save of the doctor's room had already given the branch an `updatedAt`, so 409 `stale` was the right answer. The test now reads the settings' `updatedAt` first. No assertion changed.
- `apps/api/test/realtime/screen-token.test.ts`: the app is built with `relay: true`, as the latency test does. Without it the relay never runs in tests (A-05-05), so nothing could reach Centrifugo. No assertion changed.

## Stopped at
Done: contracts and tables (a6b25e4), the API (12e9faa) and the review fixes (eef09b5), `verify` green; PR open. Next: A-05-07 (tickets and the QR read).

## Evidence
- `pnpm verify` on the reviewed tree: all green (`typecheck+lint+test` 580 s, 1,707 API tests; `drift`; `e2e` 52 journeys, 258 s). `verify:full` was not run here: the slice touches no build, boot check, harness, generator or CI; CI's `verify (full)` is the gate (ADR-0033).
- Isolation suite (direct and pooled) with the `queue_screen` case, RLS presence, privileges (`queue_screen` for shifa_app, `screen_pairing` for shifa_auth only): pass (177 db tests in the targeted run).
- New tests: `screens` (18), `screen-devices` (11), `screen-state` (8), `screens-review` (7), `screen-token` against Centrifugo 6.10.4 in Testcontainers (3: channel and claims, a call delivered after commit, the disconnect on revoke). Leak test: no patient name, phone, file number or id, and no appointment id, in either screen read.
- Red phase: 18 tests failed with 404 before any route was wired.
- Reviewer: 2 blocking (B1 fixed; B2 is process, noted above), 11 non-blocking (8 fixed, 3 in the backlog). Security reviewer: no blocking; 3 should-fix (all fixed; the 8-digit question is for the owner), notes fixed or in the backlog.
