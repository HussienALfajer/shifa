# Invariants

Status: Living · Last updated: 2026-12-25 · Owner: product owner · Sources: specs A-01a to A-07, [ADR-0004](../adr/0004-postgresql-pooled-tenancy-rls.md), [ADR-0010](../adr/0010-web-apps-stack.md), OD-242 to OD-244

What must stay true whatever fails: a slow database, a killed server, a cut line, a deploy. A change that can break one of these names it in its slice, and a failure rehearsal ([failure-rehearsal](../process/failure-rehearsal.md)) checks the ones marked so. A broken invariant stops the release; a slow screen does not.

| # | Invariant | What holds it | What proves it |
|---|---|---|---|
| 1 | No request reads or changes another clinic's rows. | FORCE RLS on every tenant table, `withTenant()` per transaction, the guard's scope | `packages/db/test/isolation/`, `test/architecture/rls-presence.test.ts`, the API's isolation cases |
| 2 | A write the server acknowledged is still there after a crash or restart. | The answer leaves after COMMIT; WAL archived (RPO 5 minutes when the disk itself is lost, ADR-0029) | Rehearsal `kill` (API killed; the test PostgreSQL runs with `fsync=off`, so a power cut of the database is **not** proven here) |
| 3 | A write that got no answer is applied once, however often it is sent again. | Client-chosen ids (`commandId`, `id`), the outbox sends the same one; a slow database keeps the command for another try (`offline-slow.ts`) | `apps/api/test/offline/`, `e2e/tests/clinic-web-a05-offline.spec.ts` (3) |
| 4 | A payment is never taken twice and never deleted. | Idempotency id per payment, voids with a reason, no DELETE privilege | `apps/api/test/billing/`, `packages/db/test/privileges.test.ts` |
| 5 | Reception keeps working when the server is away, slow or answering 502, 503 or 504. | Browser deadline 15 s, the offline store and outbox (OD-242) | `packages/web-shell/test/deadline.test.ts`, `a05o-offline-board.test.tsx`; rehearsals `stall`, `cut`, `lock`, `blackhole` (every answer is 2xx or 503 within 15 s) |
| 6 | Everything answers again within 5 s of the cause going away, without a restart. | Database time limits, broken connections destroyed (OD-243) | Rehearsals `stall`, `lock`, `cut`, `blackhole` |
| 7 | Reception, doctor and screens see a queue change within 2 s on a LAN (A-05 criterion 20). | Outbox relay and Centrifugo; polling every 15 s without it | `apps/api/test/realtime/latency.test.ts` |
| 8 | A chart with ten years of visits opens within 1 s at p95 on the server (OD-244). | Indexes that lead with the chart, a timeline in pages, the last ten readings only | `apps/api/test/clinical/chart-speed.test.ts` (500 visits, one caller); on the staging server: not yet |
| 9 | No patient data in logs, metrics, traces, errors or URLs. | Allowlists in `telemetry/scrub.ts` and the Collector | `apps/api/test/telemetry/*-leak.test.ts` |
| 10 | A signed clinical note never changes; corrections are addenda. | Triggers `visit_guard`, `visit_content_guard` and `visit_addendum_guard` (migration `20261223064839_a07_signing_guard`), whatever the caller | `packages/db/test/visit-guards.test.ts`, `apps/api/test/clinical/signing.test.ts`, `apps/api/test/clinical/addenda.test.ts` |
