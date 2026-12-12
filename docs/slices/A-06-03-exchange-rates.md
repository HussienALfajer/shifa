# A-06-03 Exchange rates: entry, history, guards and overrides

Status: In progress · Tier: T0 · Branch: `feat/A-06-03-exchange-rates`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 5–8, 33 (criterion 9 removed) (rate entered, override) · Requirements: BIL-06 to BIL-09 (BIL-10 deferred)

## Goal
An accountant enters today's rates several times a day with history and old-pound guards; every reader gets the current rate and its age.

## Plan
1. Contracts — rate entry, current rates, history.
2. Database — append-only `exchange_rate` (receive, give ≤ receive, effective time, author, source, reason; no UPDATE/DELETE grants), branch override.
3. API — current-rate choice (latest not in the future, branch over clinic), stale flag, none-since-branch-day-began flag, confirmation over the clinic's limit (default 10%) with a required reason, ×100/÷100 refusal, override validation (`billing.rates.override`, reason, deviation within the maximum) as a function A-06-06 calls.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: unit tests of current-rate choice, cross rates and each guard; API tests of entry, split rates, future rate, override bounds and audit; append-only grants test; isolation cases.
Estimated hand-written lines: ~3,500 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- **The reference rate is dropped** (owner, 2026-12-11; criterion 9 removed): no `reference_rate` table, route or field; removed from the plan above.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «أسعار اليوم» (`GET /billing/rates/now`, the rates signal), «أسعار الصرف» (`GET/POST /billing/rates`: `changePct`, required reason over the confirmation limit, `old_pound`, `give_above_receive`, `not_today`, ending a branch rate), the no-rate and stale rows of «الدفع», the override bound check A-06-06 calls.
- Spec criteria added: 34 (rate states; gaps 1–7), 50 (gaps 43–45); improvements 3 (signal `billing.rates`) and 19 (`changePct`).
- Components: none.

## Stopped at
Planned 2026-12-11. Started 2026-12-12 (A-06-01 and A-06-02 merged).

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
