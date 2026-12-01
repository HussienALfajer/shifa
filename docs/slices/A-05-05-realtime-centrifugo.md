# A-05-05 Realtime: Centrifugo, signals after commit, staff channels

Status: Planned · Tier: T0 (infrastructure, tenancy) · Branch: `feat/A-05-05-realtime-centrifugo`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 19 (transport), 20 · Requirements: SCH-29 (transport) · Decisions: ADR-0015, OD-167

After [A-05-04](A-05-04-next-patient-expected-time-delay.md) (it publishes every queue change). First realtime in the product.

## Goal
Reception and doctors see every queue change within 2 s on a LAN: the API publishes a minimal signal after commit to a tenant × branch channel of Centrifugo, clients refetch, and a reconnecting client recovers missed signals from history.

## Plan
1. **Infrastructure** — Centrifugo OSS v6 and Valkey pinned by digest in the local compose (`infra/realtime/`), CI service for the tests, `pnpm env:check` line, observability (metrics scraped, health in `obs:smoke`), a deployment note for production hosts (no hosts committed); an ADR only if ADR-0015 needs amending.
2. **Database** — `realtime_outbox` (tenant, channel, payload of codes and ids, created, sent): FORCE RLS, isolation case; written in the same transaction as the change.
3. **API** (`modules/realtime`) — relay publishing after commit (at-least-once, ordered per channel, retried, pruned); `POST /realtime/token` (connection JWT, short-lived) and subscription tokens for `queue:<tenant>:<branch>` limited to the member's branches and `queue.view`; signals `{ entity, id, version, kind }` only, never names or numbers of patients; history and recovery enabled per namespace.
4. **Web** — a small shared client in `packages/web-shell` (connect, subscribe, recover, refetch hook, fallback flag); no screens.

Tests written first: a signal arrives after commit and never for a rolled-back change; a member of another tenant or branch cannot subscribe (token refused); token expiry and refresh; recovery after a disconnect; ≤ 2 s from «التالي» to a second client (20); leak test of every signal payload; relay survives a Centrifugo restart.
Estimated hand-written lines: ~3,500.

## From A-05-01
Rows: the realtime row of every live screen; staff signals `{ kind: "queue" | "screens" }`, screen signals `{ kind: "screen" | "call" | "test" }`, `GET /realtime/token`; no personal data in any signal (leak test).
Names: `GET /realtime/token` (not `POST`) and `GET /screen/realtime-token`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): unchanged: **~3,500**.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- A-10 (voice calls) reuses this relay with its own payload exception (ADR-0015).
