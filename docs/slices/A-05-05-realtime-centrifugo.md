# A-05-05 Realtime: Centrifugo, signals after commit, staff channels

Status: In review (built 2026-12-02) · Tier: T0 (infrastructure, tenancy) · Branch: `feat/A-05-05-realtime-centrifugo`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 19 (transport), 20 · Requirements: SCH-29 (transport) · Decisions: ADR-0015, ADR-0032, OD-167 · Contract: [screen contract](../specs/scheduling/A-05-screen-contract.md) rows «الدور اليوم» Live updates, «دوري» Live updates, Realtime (Staff token, Staff signal; the screen signal's transport)

After [A-05-04](A-05-04-next-patient-expected-time-delay.md) (merged; it publishes every queue change). First realtime in the product. Refined (2026-12-02) against the code A-05-02 to A-05-04 built: one slice in **two parts, each ending at a green, committed checkpoint**, within the ~4,000-line budget (ADR-0032). The second-session critique of A-05's T0 plans was waived by the owner (roadmap, A-05); the security reviewer reads the relay's cross-tenant claim (step 2) with care.

## Goal
Reception and doctors see every queue change within 2 s on a LAN: the API writes a minimal signal in the same transaction as the change, a relay publishes it after commit to a tenant × branch channel of Centrifugo, clients refetch, and a reconnecting client recovers missed signals from history or refetches everything.

## Plan
Code lives in a new `apps/api/src/modules/realtime/` (outbox writer, relay, token, Centrifugo HTTP client) with an `index.ts` surface; the queue module calls it, never the reverse. Web: `packages/web-shell/src/realtime/`. Flutter: none (the patient app's live position comes later).

### Part 1: infrastructure, outbox and relay (checkpoint 1, ~1,900 lines)
1. **Infrastructure**
   - `infra/realtime/compose.yml` and `config.json`: Centrifugo OSS v6 and Valkey, each pinned by digest; namespace `queue` with `history_size` 100, `history_ttl` 10 min, `force_recovery`, `allow_subscribe_for_client` off (server-side subscriptions from the token only, step 4), presence off, publish from clients off; the HTTP API behind an API key; WebSocket only (SSE and HTTP-streaming off).
   - `pnpm realtime:up` / `realtime:down`; the clinic and admin Vite proxies forward `/connection/websocket` to Centrifugo, so the browser stays same-origin.
   - Tests start Centrifugo with Testcontainers (`GenericContainer`, the same digest), as the database tests do; CI needs no service.
   - `pnpm env:check`: one line for the Centrifugo image digest being pulled (warn).
   - Observability: Centrifugo's Prometheus metrics scraped by the local collector, its health in `obs:smoke`; relay metrics (pending rows, oldest pending age, publish failures) through OpenTelemetry, never a tenant or patient value as a label.
   - `docs/process/realtime.md`: running it locally and the production note (the API key and token secret as secrets, the WebSocket behind the same reverse proxy; no hosts committed). ADR-0015 stays as it is.
2. **Database** (expand only; `/db-migration`, `/rls-policy`)
   - `realtime_outbox` (`id` bigint identity, `tenant_id`, `channel` text, `payload` jsonb, `created_at`, `attempts`, `next_attempt_at`): FORCE RLS, tenant policy, INSERT for `shifa_app` only (no SELECT, UPDATE or DELETE through the tenant path), classification `operational`, isolation case direct and pooled.
   - The relay reads across tenants through one `SECURITY DEFINER` function `realtime_outbox_claim(batch int)` (owned by a dedicated no-login role, `search_path` fixed, EXECUTE granted to `shifa_app` only): it deletes up to `batch` due rows `FOR UPDATE SKIP LOCKED` in `id` order and returns them; `realtime_outbox_retry(ids, until)` puts failed rows back. No BYPASSRLS role, no second pool. A payload holds ids, numbers and kinds only, so the function never returns patient data.
3. **API: writer and relay**
   - `signal(tx, tenantId, branchId, payload)` validates the payload against the strict contract schema (step 5) and inserts one row in the caller's transaction: a rolled-back change leaves no signal.
   - `bumpOccurrence()` (the one place every queue write passes, A-05-02 to A-05-04) writes `{ kind: "queue", queueId, version }` after the bump, so every write publishes without touching each service.
   - A-04's writes of an appointment whose occurrence is today (book, confirm, cancel, reschedule out of or into today) bump that occurrence too, so the board's `version` moves and a signal follows. The appointments module declares a port, the queue module implements it (no import cycle; `test/architecture` keeps the boundary).
   - Relay (`RelayService`, started on module init, stopped at shutdown): after a request's transaction commits it is nudged to run at once (in-process, no wait for the timer); otherwise it runs every 500 ms. It claims a batch, publishes each row with Centrifugo's `publish` (HTTP API, 2 s timeout), in `id` order per channel; on failure the row returns with back-off (1 s doubling to 30 s), so delivery is at least once. A row older than 10 min is dropped and counted (a client that missed it refetches through recovery). Several API processes share the work through `SKIP LOCKED`. A duplicate or an older `version` is harmless: clients compare versions.
4. **Contracts** (`packages/contracts/src/realtime.ts`)
   - `RealtimeSignal`: a discriminated union, `.strict()`: `{ kind: "queue", queueId, version }` now; `{ kind: "screens", version }`, `{ kind: "screen", version }`, `{ kind: "call", callId }`, `{ kind: "test" }` declared for A-05-06, which publishes them. Ids are UUIDs, numbers integers; no string field can hold free text.
   - `GET /realtime/token` → `token`, `expiresAt`, `channels[]`, `url` (the WebSocket path).

Tests written first: `outbox.test.ts` (db: a committed write leaves one row, a rolled-back one none; the tenant path cannot read, update or delete rows; claim from two connections never returns a row twice; isolation case); `relay.test.ts` (with Centrifugo in Testcontainers: a signal reaches a subscribed test client after commit; never for a rolled-back change; per-channel order; Centrifugo stopped then restarted: rows wait and arrive; a row past 10 min dropped and counted); `signals.test.ts` (each queue write of A-05-02 to A-05-04 and each A-04 write on today's appointment writes exactly one signal with the new `version`; a future appointment writes none); `signal-leak.test.ts` (every payload written by the whole queue suite parsed against the strict schema; no name, phone or file number of the synthetic patients appears in any row).

### Part 2: tokens, recovery and the web client (checkpoint 2, ~1,600 lines)
5. **API: token** (`/add-endpoint`)
   - `GET /realtime/token`, `@RequirePermission('queue.view')`: a connection JWT (HS256, the secret shared with Centrifugo, 5 min) whose `sub` is the member and whose `channels` claim lists one channel, `queue:<tenant>:<branch>` for the session's current branch, only when the member reaches that branch (a branch-scoped role elsewhere 403, an archived branch 404). Server-side subscriptions, so a client cannot ask for another channel at all. A branch switch fetches a new token. A support session gets one (it reads the board).
   - Config keys in `src/config/env.ts` with a test: `REALTIME_API_URL`, `REALTIME_API_KEY`, `REALTIME_TOKEN_SECRET` (≥ 32 bytes), `REALTIME_WS_PATH`; `.env.example` updated. Without them the API starts, the relay idles and the token route answers 503 `realtime_unavailable` (clients poll).
   - Route matrix row, OpenAPI and the Dart client regenerated, contract test.
6. **Web** (`packages/web-shell/src/realtime/`; `centrifuge` npm package, pinned)
   - `RealtimeProvider`: connects with `getToken` (refresh before expiry, 401 → sign-in flow as other requests), reconnects with back-off, exposes `live` (false while disconnected).
   - `useQueueSignals(onSignal)` and `useRefetchOnSignal(queryKey, select)`: on `{ kind: "queue" }` with a newer `version`, invalidates the TanStack Query keys of `GET /queue/today` (or one card); on a failed recovery (`wasRecovering` without `recovered`) invalidates all queue keys.
   - Polling fallback: while `live` is false for more than 5 s, the hooks refetch every 15 s (criterion 19's fallback, for staff screens too). No screens: A-05-11 and A-05-15 use the hooks.

Tests written first: `token.test.ts` (route matrix; claims: one channel, current branch, 5 min; another tenant's branch and a branch-scoped role elsewhere 403; archived branch 404; Centrifugo refuses a token of another secret, an expired one, and a subscription to a channel not in the token; refresh); `recovery.test.ts` (a client disconnected, three signals published, reconnect: recovered in order; history expired: `recovered` false); `latency.test.ts` (API press of «التالي» to a second subscribed client ≤ 2 s, 20 runs, the 95th percentile asserted; criterion 20 at transport level, the browser case in A-05-11's end-to-end); web unit tests with a fake Centrifuge client (invalidate on a newer version, ignore an older one, full refetch on failed recovery, polling starts after 5 s offline and stops when live).

### At every checkpoint
`pnpm verify` green and a commit; `Stopped at` updated. At the end: `pnpm verify:full` (the migration, the isolation suite, boot check with and without the realtime keys), the `reviewer` and `security-reviewer` agents on the whole diff, blocking findings fixed.

Estimated hand-written lines: ~3,500 (part 1 ~1,900: infrastructure and docs ~350, migration, functions and isolation ~250, writer, relay and the A-04 port ~550, tests ~750; part 2 ~1,600: contracts and token ~300, config ~80, web client ~350, tests ~870). Unchanged from the plan and the A-05-01 re-estimate.

## Decisions made in this refinement (technical; for the reviewers)
- **One channel per token, the current branch**: the contract's "of the member's branches" is read as the branch the session works in; a switch fetches a new token. Least privilege, and the board is per branch.
- **Server-side subscriptions from the connection token** instead of separate subscription tokens: fewer moving parts, a client cannot name a channel.
- **Cross-tenant claim through a `SECURITY DEFINER` function**, not a BYPASSRLS role or a new pool (ADR-0043 keeps one pool per kind).
- **A revoked permission** keeps receiving signals until the token expires (≤ 5 min): a signal holds no data, and the refetch it triggers is refused.
- **Staff screens poll too** when the socket is down (15 s, as the screens), driven by `live`.

## Owner's answers (2026-12-02)
- Plan approved as one slice in two parts with checkpoints; the technical decisions above kept (sixteen slices stay).

## From A-05-01
Rows: the realtime row of every live screen; staff signals `{ kind: "queue" | "screens" }`, screen signals `{ kind: "screen" | "call" | "test" }`, `GET /realtime/token`; no personal data in any signal (leak test).
Names: `GET /realtime/token` (not `POST`) and `GET /screen/realtime-token`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): unchanged: **~3,500**.

## Read in from A-05-02 to A-05-04 (2026-12-02)
- Every queue write passes `bumpOccurrence()` in `modules/queue/queue-store.ts` (calls, moves, order, walk-ins, the no-show sweep run at read): one hook point for the signal.
- `queueId` is a name-based UUID of the occurrence (`queue-id.ts`): safe in a signal.
- A-04's booking and lifecycle writes do not bump the occurrence today, so the board would not see a booking or a cancel for today: closed here (step 3).
- No background worker exists in the API yet: the relay is the first (`OnModuleInit`), stopped cleanly at shutdown.
- Database tests already use Testcontainers; Centrifugo follows the same way, so CI needs no service.

## Left to A-05-06
`GET /screen/realtime-token`, the `screen:<tenant>:<screenId>` namespace and its config, and publishing `screens`, `screen`, `call` and `test` through `signal()`.

## Built in part 1 (changes from the plan, for the reviewers)
- **Outbox id is `uuid` `uuidv7()`, not a bigint identity**: `test/schema-keys.test.ts` (A-01a criterion 1) refuses every sequence, since a counter would show other clinics' writes. PostgreSQL 18's `uuidv7()` is time-ordered, so `ORDER BY id` keeps write order.
- **Claim leases, it does not delete**: `realtime_outbox_claim(batch, lease_ms)` moves `next_attempt_at` by a lease (10 s) and counts the attempt. `realtime_outbox_done(ids)` deletes after the publish and `realtime_outbox_retry(ids)` applies the back-off. A relay that crashes mid-batch loses nothing: its rows come back when the lease ends, so delivery stays at least once.
- **A fourth function, `realtime_outbox_backlog()`**: integers only (pending count, oldest age in s), for the relay's gauges.
- **The role**: `shifa_realtime` (NOLOGIN, NOINHERIT, no BYPASSRLS) in `sql/roles.sql`. `shifa_owner` may `SET ROLE` to it without inheriting its rights, because PostgreSQL requires that to hand the functions over. The migration grants it `CREATE` on `public` only for the hand-over and revokes it in the same migration. Its one policy, `realtime_outbox_relay` (`USING (true)` for that role alone), has a `roleAccess` reason. The RLS presence check now accepts `shifa_realtime` as a side role, and `test/privileges-relay.test.ts` pins the role, its one table and the four functions.
- **shifa_app holds SELECT too** (its own clinic's rows, tenant policy): the isolation case needs a read path, and a pending signal holds ids only. It never holds UPDATE or DELETE.
- **The relay's nudge**: a global interceptor calls `relay.nudge()` after any request that wrote a signal. The handler has answered, so its transaction has committed.
- **Without Centrifugo configured** the relay still runs and drops each signal at once, so the outbox does not grow. Tests build the app with the relay off, so the outbox rows stay for them to read.
- **Centrifugo on 127.0.0.1:8010**: GlitchTip of the observability stack holds 8000.
- **A-04 port lock order**: superseded by review B1 (below). The bump now runs after the A-04 commit.
- **Not done here (backlog)**: scraping Centrifugo's Prometheus metrics into the local stack with a health line in `obs:smoke`, and the `env:check` line for the image. Both touch the observability and env-check suites well beyond this slice; the relay's own metrics go out through OpenTelemetry.

## Built in part 2 (changes from the plan, for the reviewers)
- **Token `exp` uses the real clock**, not the injected one: Centrifugo checks it against its own clock. `sub` is the membership id, or the person's id for a support session (no membership). Claims are `sub`, `iat`, `exp` and `channels`, nothing more.
- **No active branch → 404** (`branchId` null, or the branch archived since the switch: the principal drops an archived branch). A branch the member's roles do not reach → 403 (`branch_not_held` or `forbidden`). The guard already refuses most of these first.
- **The route matrix expects 503** for every allowed caller: its app runs without Centrifugo. `Expected` now includes 503.
- **Web keys**: tenant keys lead with the clinic (web-shell rule). So after a failed recovery the client refetches every query whose key holds `'queue'` (`QUEUE_KEY`), using a predicate rather than a key prefix. `useShellRealtimeToken()` gives the provider its token through the shell's client; a 503 means no connection and polling. Key `RealtimeProvider` by branch: a switch reconnects with a new token.
- **Vite**: `/connection/websocket` is proxied (`ws: true`) to `SHIFA_REALTIME_URL`, default `http://127.0.0.1:8010`. `test/vite-proxy.test.ts` now expects the two keys.

## Review (reviewer and security reviewer, 2026-12-02)
- **B1 (blocking, fixed)**: A-04's writes locked the counter or appointment before the occurrence, and queue writes lock the occurrence first. A queue booking racing a walk-in or an arrival, or a confirmation racing an arrival, could deadlock, and a queue write that lost answered 500. A-04's occurrence bump now runs **after the A-04 commit, in its own transaction that locks only the occurrence** (`TodayChangesPort.changed(scope, rows)`). It never fails the committed write: a failure is logged and the board catches up at the next signal or the 15 s poll. `test/realtime/today-concurrency.test.ts` races bookings with walk-ins and confirmations with arrivals: no 500, every change signalled. The earlier note on the lock order is superseded.
- **Security review 1, fixed in part**: the four relay functions act only when `app.tenant_id` is unset. Inside a clinic's transaction they lease, delete, re-time and count nothing (`packages/db/test/realtime-outbox-gate.test.ts`). The relay parses each payload against the strict schema again before publishing, and drops anything else. The DB CHECK on the payload's keys is in the backlog.
- **Security review 4 and 5, fixed**: a realtime secret equal to `BETTER_AUTH_SECRET` or `AUTH_HMAC_KEY` stops the start, and the WebSocket path cannot be `//host` (config and contract; `test/config-realtime-review.test.ts`).
- **Review N1, fixed**: the web client retries a failed first token fetch (1 s doubling to 30 s); only a 503 means no realtime (`test/realtime-retry.test.tsx`). **N5, fixed**: the relay stops in `beforeApplicationShutdown`, before the pool closes. **N3**: the relay's comment now says order holds within a run.
- Non-blocking items left: `docs/backlog.md`, "From A-05-05".

## Locked test changes
- `packages/db/test/realtime-outbox.test.ts`: ids are uuid strings, no longer integers (the schema-keys rule above). The order check sorts strings, and the retry calls pass a string id. No assertion was loosened.
- `apps/api/test/realtime/realtime-infra.test.ts`: the published port is `127.0.0.1:8010:8000`, not `8000:8000`, because GlitchTip holds 8000.
- `apps/api/test/realtime/relay.test.ts` (before locking): "the outbox is empty" now waits up to 3 s for the relay to settle its run. A client can see a publication before its row is deleted. The expectation itself (0 rows) is unchanged.
- Not locked, changed by the planned behaviour: `apps/api/test/queue/emergency-move.test.ts` re-reads the card's version after a booking of today, because that booking now moves the version (step 3).

## Stopped at
Done: both parts, review fixes, `verify:full` green; PR open. Next: A-05-06 (screens) uses `signal()` and the relay for the screen channel.

## Evidence
- `pnpm verify` at checkpoint 1 and checkpoint 2: all green (fast, affected; e2e included).
- `pnpm verify:full` on the reviewed tree (commit 236e6b0): all green, 15 steps (`typecheck+lint+test` 880 s, `build`, `boot`, `ui-browser`, `ui-storybook`, `ui-screenshots`, `e2e` 52 journeys). `boot` runs without the `REALTIME_*` keys; their presence is covered by `test/config-realtime*.test.ts` and the Testcontainers tests that build the app with them.
- Isolation suite (direct and pooled), RLS presence, privileges and `privileges-relay`: pass, with the `realtime_outbox` case.
- Realtime tests against Centrifugo 6.10.4 in Testcontainers: relay (7), token (9), recovery (2), latency (p95 of 20 presses ≤ 2 s), today concurrency (no 500).
- Reviewer: 1 blocking (B1, fixed), N1 to N8 (N1, N3, N5 fixed; the rest in the backlog). Security reviewer: no blocking; findings 1, 4 and 5 fixed, 2, 3 and 6 in the backlog.

## Notes for the next session
- A-10 (voice calls) reuses this relay with its own payload exception (ADR-0015).
- A-05-08's commit-ordered change counter is separate from the outbox (the outbox is deleted as it is sent).
