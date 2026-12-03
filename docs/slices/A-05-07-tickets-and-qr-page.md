# A-05-07 Tickets and the public QR status read

Status: In review (built 2026-12-02/03) · Tier: T0 (a public route, tokens) · Branch: `claude/trusting-curie-di84ix` (the cloud session's branch; planned as `feat/A-05-07-tickets-and-qr-page`)
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 14 (data), 15 (reprint), 16, 40 and 46 (server side) · Requirements: SCH-28 · Decisions: OD-166, OD-168, OD-178, ADR-0032 · Contract: [screen contract](../specs/scheduling/A-05-screen-contract.md) rows «حضر» (`ticket`), «مراجع بدون موعد» Add (`ticket`), Reprint a ticket, Public QR page «Your turn»

After [A-05-06](A-05-06-waiting-room-screens.md) (branch ticket settings are A-05-03's). The printed page and the public page are drawn in A-05-01 and built in A-05-12. Refined (2026-12-02) against the code A-05-02 to A-05-06 built: one slice in **two parts, each ending at a green, committed checkpoint**, within the budget (ADR-0032). The second-session critique of A-05's T0 plans was waived by the owner (roadmap, A-05); the security reviewer reads the token, the lookup function and the public route with care.

## Goal
Each waiting patient's ticket has the data it prints (clinic, branch, doctor or room label, number, «قبلك N», expected time, QR link) from the arrival and walk-in answers and from reprint; anyone holding the QR sees their place, ahead count, expected time and delay, never personal data or ids, until the branch day ends.

## Plan
Code lives in `apps/api/src/modules/queue/` (`ticket-token.ts`, `tickets.service.ts`, `tickets.controller.ts`, `public-queue.controller.ts`, `public-queue.service.ts`); reads reuse `orderQueue()`, the expected times and delay of A-05-04 and the label rule of A-05-06 (`screen-read.ts`), never a second copy.

### Part 1: ticket data, token and reprint (checkpoint 1, ~1,300 lines)
1. **Contracts** (`packages/contracts/src/queue-tickets.ts`)
   - `Ticket` (contract shape): `clinicName`, `branchName`, `label`, `ticketNumber`, `ahead`, `expectedAt`, `printedAt`, `width` (`58`/`80`), `url`, `provisional` (always false from the server; the device sets it offline), `copy`.
   - Arrival answers `ArriveResult` = `QueueMoveResult` + `ticket` (the arrive route only; other moves keep `QueueMoveResult`); `AddWalkInResult.ticket` becomes `Ticket` (was `z.null()`).
   - `GET /queue/entries/:appointmentId/ticket` → `Ticket` with `copy: true`; 409 `not_waiting` (done, no-show, cancelled), 404 `not_found` (not today, another branch the member cannot reach).
2. **Database** (expand only; `/db-migration`, `/rls-policy`)
   - `queue_ticket_token` (`tenant_id`, `appointment_id`, `queue_id`, `token_hash` bytea unique (SHA-256), `origin` (`server`/`provisional`), `expires_at`, `created_at`): FORCE RLS, tenant policy, classification `operational`, isolation case direct and pooled. One `server` row per appointment and day; a `provisional` row is added by A-05-09 at sync.
   - Public lookup across clinics through one `SECURITY DEFINER` function `queue_ticket_lookup(hash bytea)` owned by a NOLOGIN role (as `shifa_realtime`), `search_path` fixed, EXECUTE for `shifa_app` only: it returns `tenant_id`, `appointment_id`, `expires_at`, `origin` of the one matching row, nothing else. Rows are deleted 2 days after `expires_at` (on mint, per tenant), so a token answers 410 for two days and 404 after.
3. **API**
   - **Token** (`ticket-token.ts`): 128 bits, base64url, 22 characters, so the URL `CLINIC_WEB_URL/q/<token>` stays short for a 26 mm QR. It is **derived**, not stored: HMAC-SHA256 under a key derived from `AUTH_HMAC_KEY` (label `shifa queue ticket token`) of `tenant · appointment · local date`, truncated to 128 bits. Only its SHA-256 is stored; reprint recomputes the same token, so no token or ciphertext lies at rest.
   - Minting in the arrival and walk-in transactions (`moves.service.ts`, `walk-ins.service.ts`): upsert the `server` row, `expires_at` = the next local midnight in the branch's `time_zone` (the branch day end); a no-show undone and arrived again keeps the same token.
   - `buildTicket(tx, appointment)`: clinic and branch names, the label from the branch's `ticketLabel` (doctor and room, or room; the doctor's name when no room, criterion 44), number, `ahead` and `expectedAt` from `orderQueue()` and the expected times, `width` from `ticketWidth`, `printedAt` now.
   - Reprint (`/add-endpoint`): `@RequirePermission('queue.manage')` (doctor: own patients); allowed while `waiting` or `in_room`; audit `queue.ticket_reprinted` (appointment id and ticket number; never the token).

Tests written first: `tickets.test.ts` (arrival and walk-in answers carry the ticket: label per branch setting, width, ahead and expected time equal to the board's; reprint returns the same `url` with `copy: true`; 409 `not_waiting`; 404 for another branch; route matrix incl. doctor own and support 403; the audit row holds no token); `ticket-token.test.ts` (unit: 22 characters base64url, stable for the same inputs, different per appointment, tenant and date; `expires_at` at the local midnight in `Asia/Damascus` and in a second zone, with a fake clock across a DST change); isolation case for `queue_ticket_token`; the function returns only the four columns and is executable by `shifa_app` only.

### Part 2: the public read (checkpoint 2, ~1,500 lines)
4. **Contracts** — public `GET /public/queue/:token` → `PublicQueueStatus`: `clinicName`, `branchName`, `label`, `state` (`waiting`, `called`, `done`, `cancelled`), `ticketNumber`, `nowNumber`, `ahead`, `expectedAt`, `delayMinutes`, `clinicPhone` (the branch's phone, or null; I22), `refreshSeconds` (20), `provisionalOrigin`. `.strict()`: no id field exists. Errors 404 `not_found`, 410 `expired`, 404 `not_synced`, 429 `rate_limited`.
5. **API** (`@Public()`, `/add-endpoint`)
   - Format first, no database: 22 characters base64url → lookup; the offline format (`p` + the local date `YYYYMMDD` + 22 characters, minted by the device in A-05-13) → lookup, and when unknown 404 `not_synced` while its date is today or yesterday, else 410 `expired`; anything else → 404 `not_found`.
   - Lookup through `queue_ticket_lookup(sha256(token))`; unknown → 404, past `expires_at` → 410; both after the same single query, so no branch of the code runs more work for one than for the other.
   - A found token opens a scope through a new `ticketScope({ tenantId })` (beside `linkScope()` and `deviceScope()`, fenced in `test/architecture/tenant-access.test.ts` to `public-queue.service.ts`), then reads under `withTenant()`. States: `waiting` (with `ahead`, `expectedAt`, `delayMinutes`, `nowNumber`), `in_room` → `called` (the room's label), `done` and a no-show after arrival → `done` («انتهى دورك»), `cancelled` → `cancelled`.
   - Headers on every answer, errors too: `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`.
   - Rate limit per IP (an HMAC of the address, IPv6 by /48 as `networkOf`): 120 reads a minute (a waiting room behind one Wi-Fi shares an address: 30 phones at 20 s) and 20 misses (404/410) per 10 minutes, then 429 `rate_limited` with `Retry-After`. Counted in memory per API process (fixed window, bounded map); the production note adds the reverse proxy's limit. Behind a proxy the address question is the backlog item of A-05-06.
   - The token is never logged: request logs carry the route template only and spans drop `url.*` (A-01); the redact list gains `token`; a 404/410 logs no value.
   - `registerProvisionalToken(tx, appointment, token)` exported for A-05-09 (a `provisional` row, same expiry); `provisionalOrigin` true when the token read is provisional or the entry has one.

Tests written first: `public-queue.test.ts` (each state; `ahead` 0; delay; `clinicPhone` null and set; expiry at the branch day end with a fake clock: 200 before, 410 after, 404 two days later; offline format: `not_synced` today, `expired` for an older date; a provisional row registered answers with `provisionalOrigin`; headers on 200 and on errors); `public-queue-leak.test.ts` (every answer of the suite parsed by the strict schema; no synthetic name, phone, file number, patient or appointment id or token anywhere in the body); `public-queue-timing.test.ts` (200 unknown and 200 expired lookups interleaved: the medians differ by less than 2 ms); `public-queue-limit.test.ts` (121st read and 21st miss 429; another address unaffected; the window resets); `ticket-redaction.test.ts` (a read with the in-memory log and span exporters: the token appears in no log line and no span attribute or name); route matrix row (`@Public()`); OpenAPI and the Dart client regenerated, contract test.

### At every checkpoint
`pnpm verify` green and a commit; `Stopped at` updated. At the end: `pnpm verify:full` (the migration, the isolation suite), the `reviewer` and `security-reviewer` agents on the whole diff, blocking findings fixed.

Estimated hand-written lines: ~2,800 (part 1 ~1,300: contracts ~150, migration, function and isolation ~200, token, minting, ticket and reprint ~400, tests ~550; part 2 ~1,500: contracts ~100, public read, scope, headers and limit ~500, tests ~900). Unchanged from the A-05-01 re-estimate.

## Decisions made in this refinement (technical; for the reviewers)
- **A derived token, only its hash stored**: reprint must print the same QR (contract), and hashing at rest forbids keeping the token. An HMAC under a server key is indistinguishable from random to anyone without the key, and leaves nothing to leak at rest. A key rotation changes the link of a ticket reprinted that day only; printed links keep working (their hash is stored).
- **404 `not_found` and 410 `expired` stay distinct** (the contract) rather than "answer alike" (the first plan): with 128-bit tokens the difference reveals nothing guessable, and the page shows the same «انتهت صلاحية الرابط» for both. The timing test keeps both paths to one query.
- **The lookup across clinics is one `SECURITY DEFINER` function** returning four columns (as A-05-05's claim): no BYPASSRLS role, no tenant in the URL.
- **The offline token carries its date**, so an old unsynced ticket expires instead of saying «لم تتم المزامنة بعد» forever; the date is not personal data.
- **A no-show after arrival reads `done`** («انتهى دورك»; OD-178): the contract's four states, and the page never says the patient was marked absent.
- **The rate limit is in memory per process**: a read must be cheap, misses are rare; a database counter would put a write on every patient's 20-second refresh.

## Owner's answers (2026-12-02)
- Plan approved as one slice in two parts with checkpoints; the technical decisions above kept.
- A no-show after arrival shows «انتهى دورك» on the public page (OD-178).

## From A-05-01
Rows: `ticket` in arrival and walk-in answers (`Ticket` shape, width and label from settings), reprint `GET /queue/entries/:id/ticket` (`copy: true`), the public read `GET /public/queue/:token` with `clinicPhone` (I22), 410 `expired`, 404 `not_synced` for the offline token format (G25). Criteria 40, 46. Golden images of the drawn tickets (80 and 58 mm; normal, «مؤقت», «نسخة»).
Names: reprint is `GET /queue/entries/:appointmentId/ticket` (`copy: true`), not `POST …/reprint`; the public read is `GET /public/queue/:token`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~2,700 + phone ~30 + offline token format ~80 = **~2,800**.

## Decisions made during the build (part 1)
- **`token_hash` is hex `text`** (repository convention for stored hashes); the row `id` is the hash's first 128 bits as a uuid, so the table keeps a single-uuid surrogate key under the RLS presence rule and the lookup still compares the full hash.
- **A dedicated NOLOGIN role `shifa_ticket`** owns `queue_ticket_lookup(text)` (as `shifa_realtime` owns the relay functions): SELECT on `queue_ticket_token` only, through a policy for that role alone; the function answers nothing inside a tenant context.
- **The label carries no «د.» prefix**: the server sends names, the clients add Arabic wording.
- **Reprint is refused in a support session** (`@NotInSupportSession`), checks the status before the day (409 `not_waiting` first), and audits `queue.ticket_reprinted` with the ticket number only, never the token.
- **A replayed arrival or walk-in returns the same ticket** (the token is derived, so the replay prints the same QR).
- Rows more than two days past expiry are deleted when a new ticket is minted (no job needed).

## Decisions made during the build (part 2)
- **`PublicQueueStatus` stays an open object** in the contract (package rule: responses are open so clients accept later fields); the leak test parses every answer with `.strict()`, so no field beyond the contract's leaves the API.
- **Two days past its day a token answers 404 by its expiry**, whether or not its row was deleted yet (deletion stays housekeeping on mint): the same single lookup decides 404 or 410.
- **Format before the database**: anything that is not a 22-character token or the offline format is a miss and 404 with no query. An offline token dated later than any zone's today is 404, not 410.
- **Past 20 misses an address's misses answer 429, its found tokens still read** (security review M1, replacing the first build's "misses block every read": 20 bad requests on a waiting room's Wi-Fi must not take every patient's page away; 128-bit tokens cannot be enumerated anyway). `not_synced` is no miss (the phone retries on its own).
- **An offline token held by another ticket throws** in `registerProvisionalToken` (security review L2): a repeat for the same appointment is a no-op, another appointment's or clinic's row is never taken over silently.
- **Reprint in another branch of the clinic answers 403 `branch_not_held`**, as every queue write (`assertManage`), not the plan's 404; the contract's comment says so (review 1).
- **The public path parameter has no length limit in the contract**, so any string reaches the format check and answers 404 as a counted miss (review 2), not 400.
- **`Retry-After`** comes from `ApiError.rateLimited(seconds)` through the global filter; the `noindex`/`no-referrer` headers are set in the `onSend` hook for every `/public/` answer, errors and unmatched paths too.
- **A cancelled ticket** is left off the board, so the read takes its number from the appointment's queue row and answers `cancelled` with no place numbers.
- The limiter keys are an HMAC of the network under a key made at start (`randomBytes`), never the address; the map holds at most 50,000 addresses per window kind.

## Locked test changes
- `apps/api/test/queue/tickets.test.ts`: the expected link origin is the test world's `CLINIC_WEB_URL` (`test/platform/support.ts`), not the production default; the assertion is otherwise unchanged.
- `apps/api/test/queue/public-queue.test.ts` and `public-queue-leak.test.ts`: setting an appointment to `cancelled` as the superuser also sets the cancel's reason, actor and time (the table's `appointment_cancel_check` refused the bare status); no assertion changed.
- `apps/api/test/queue/public-queue-limit.test.ts` (security review M1, a confirmed finding): past 20 misses a valid token from the address answers 200, not 429 (the miss limit refuses misses only); the IPv6 /48 case asserts with misses accordingly; the 429 answer is also checked for `noindex` and `no-referrer` (review 3).

## Stopped at
Part 1 done (2026-12-02): contracts, `queue_ticket_token` with its lookup function and role, the derived token, tickets in arrival and walk-in answers, reprint. Part 2 done (2026-12-03): `GET /public/queue/:token`, `ticketScope()`, the per-address limit, headers, `registerProvisionalToken()`; both reviews run and their findings fixed or in the backlog; `pnpm verify` and `pnpm verify:full` green; locked tests cleared; PR opened. Next: the owner's merge (auto-merge on green CI).

## Evidence
- `pnpm verify` (fast, affected), part 1 (2026-12-02): format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test, e2e all PASS. An earlier run failed one e2e axe check on the A-04 settings screen (`clinic-web-a04-settings.spec.ts:185`, colour contrast of a primary button); it passed in the three runs after, and this slice changes no UI.
- `pnpm verify` (fast, affected), part 2 with the review fixes (2026-12-03): all nine steps PASS. The run before failed four A-05-03 walk-in tests with `session lost: 401` (the test clock against the sessions' absolute limit under load, as the date turned); they passed alone (13/13) and in the next full run.
- `pnpm verify:full` on `8ca7cae` (2026-12-03): format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test, build, boot, ui-browser, ui-storybook, ui-storybook-build, ui-screenshots, e2e: all green.
- Slice tests: `tickets.test.ts` 10/10, `ticket-token.test.ts` 7/7, `public-queue.test.ts`, `public-queue-leak.test.ts`, `public-queue-timing.test.ts`, `public-queue-limit.test.ts`, `ticket-redaction.test.ts` (telemetry project) all pass; route matrix, tenant-access, table-access, support matrix and OpenAPI tests pass.
- Isolation suite and privileges (`packages/db`): 151/151, `queue_ticket_token` direct and pooled; `privileges-ticket.test.ts` pins `shifa_ticket` and `queue_ticket_lookup`.
- Reviewer: no blocking findings; non-blocking 1 (403 in another branch), 2 (the path's length limit), 3 (test gaps), 4 (shared address), 5 (any-zone «أمس»): 1, 2 and the 429 headers fixed or recorded in the decisions; the rest in `docs/backlog.md` (From A-05-07).
- Security reviewer: no high findings; M1 (misses blocked valid reads on a shared address) fixed; L1 (eviction scan) fixed; L2 (an offline token taken over across clinics) fixed in `registerProvisionalToken`, with its integrity in the backlog; L3 (reprint is a GET that writes), L4 (a board per public read) and the proxy access logs in the backlog.
