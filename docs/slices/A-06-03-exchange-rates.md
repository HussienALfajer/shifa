# A-06-03 Exchange rates: entry, history, guards and overrides

Status: Planned · Tier: T0 · Branch: `feat/A-06-03-exchange-rates`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 5–9, 33 (rate entered, override) · Requirements: BIL-06 to BIL-10

## Goal
An accountant enters today's rates several times a day with history and old-pound guards; every reader gets the current rate, its age and the CBS reference.

## Plan
1. Contracts — rate entry, current rates, history, reference rate.
2. Database — append-only `exchange_rate` (receive, give ≤ receive, effective time, author, source, reason; no UPDATE/DELETE grants), branch override, platform `reference_rate` entered by a super admin.
3. API — current-rate choice (latest not in the future, branch over clinic), stale flag, none-since-branch-day-began flag, ±10% confirmation token, ×100/÷100 refusal, override validation (`billing.rates.override`, reason, deviation within the maximum) as a function A-06-06 calls; admin route for the reference rate.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Contract rows and components are added in a "From A-06-01" section at A-06-01 checkpoint 3, when this plan is re-estimated.

Tests written first: unit tests of current-rate choice, cross rates and each guard; API tests of entry, split rates, future rate, override bounds and audit; append-only grants test; isolation cases.
Estimated hand-written lines: ~3,400 (budget ~4,000; re-estimated at A-06-01 checkpoint 3).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
