# Failure rehearsal

Status: current · Last updated: 2026-12-23 · Owner: product owner · Decisions: OD-242, OD-243 · Checks: [invariants](../architecture/invariants.md)

Breaks one thing at a time under load on a throw-away copy, and fails when an invariant breaks. It runs the built API against its own PostgreSQL container with ten clinics of synthetic people and 800 device sessions; it touches no other database. It is not part of `verify` or CI: run it by hand before a release and after a change to `packages/db/src/{pool,transaction,limits}.ts`, the error filter, the auth adapter or the offline client.

## Run it
Docker running, then:

```
pnpm exec turbo run build --filter=@shifa/api
pnpm --filter @shifa/e2e rehearsal stall cut
```

Each scenario takes 15 to 45 s after about 20 s of setup; name one or more. Exit code 1 is a failure, with the API's logged errors under it.

| Scenario | What it does | Passes when |
|---|---|---|
| `load` | 20, 40, 80, then 120 requests a second for 7 s each | Every answer is 2xx or 503, within 15 s |
| `rows` | Rows each read touches, by table, with 20,000 people | No read touches over 2,000 rows |
| `reconnect` | 80, then 800 devices ask for three things at once | The 80 (the pilot) are all answered; the 800 are only measured |
| `stall` | The database answers nothing for 15 s | Only 2xx or 503, within 15 s; all well 5 s after; `/health/live` stays 200 |
| `lock` | `patient` locked for 15 s | The same |
| `cut` | Every database connection cut | The same |
| `blackhole` | Open connections go silent for good | The same |
| `kill` | The API killed during 400 writes | Every patient answered 201 is in the database |

## Results, 2026-12-23
Windows 11, 32 threads, one API process, pool of 10.

| Scenario | Result |
|---|---|
| `load` | Median 60–72 ms and p95 under 160 ms up to 80 requests a second. At 120, median 0.9 s: one API process is full at roughly 100 a second. The database runs 2 queries at once there, so the limit is the API's processor, not the pool or PostgreSQL. |
| `rows` | About 700 rows for the board, 430 for a chart, 420 for the session; no full scan. |
| `reconnect` | 80 devices: all answered, slowest 1.9 s. 800: 688 of 2,400 answered 503, slowest 15.5 s. |
| `stall` | 606 answers 503, slowest 10 s, all well after. |
| `lock` | 359 answers 503, slowest 12.4 s, all well after. |
| `cut` | 6 answers 503, all well after. |
| `blackhole` | 6 answers 503, slowest 10 s, all well after. |
| `kill` | 74 acknowledged, 74 found; ready again in 1.9 s. |

The first run found a fault no test had: an outage during the session lookup, which every request does first, answered 500 instead of 503, so reception would not have turned offline. Fixed in `better-auth.adapter.ts`.

A pilot of ten clinics with eight devices each, polling every 15 s, is about 5 requests a second.

## What it does not show
- Production hardware, a real network, PgBouncer in front or TLS: the staging run waits for OD-01 and OD-03 ([release blockers](../release-blockers.md)).
- A power cut of PostgreSQL (the container runs with `fsync=off`), a full disk, a deploy under load.
- The browser: its side is covered by the web-shell tests and the offline journeys.
- A chart with years of visits (OD-244).

## Kill switches
When a part misbehaves in production, turn it off in admin web («الميزات التجريبية»); it takes up to a minute on every server.

| Flag | Off |
|---|---|
| `realtime.staff` | Staff screens stop connecting to Centrifugo and refresh every 15 s; a connection already open ends with its 5-minute token. After turning it on again, a screen opened meanwhile goes live when it is reloaded |
| `queue.public_page` | The ticket's QR page keeps its last numbers and says the update failed |
