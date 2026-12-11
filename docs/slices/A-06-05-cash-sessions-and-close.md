# A-06-05 Cash sessions, movements and the blind close

Status: Planned · Tier: T0 · Branch: `feat/A-06-05-cash-sessions-and-close`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 22–24, 26, 33 (session opened and closed, close approved); Z report data for criterion 25 · Requirements: BIL-24 to BIL-29, BIL-36 (daily close)

## Goal
Each cashier opens their own drawer with a float per currency, records expenses and safe deposits, closes blind and sends a difference to the owner; the owner sees every session and the day's close per currency.

## Plan
1. Contracts — session, movements, expense, count, close, approval, Z report data.
2. Database — `cash_session` (one open per member and branch), `cash_session_balance` per currency, append-only `cash_movement`, `expense` with category and optional photo (A-03's upload path), expense categories.
3. API — open (online only), movements, expected balance, blind count hides expected until counted, difference per currency never netted, threshold and approval (`billing.cash.approve`), sessions per branch, «لم يُغلق» past the branch day, Z report data; the currency-toggle refusal of A-06-02 wired.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Contract rows and components are added in a "From A-06-01" section at A-06-01 checkpoint 3, when this plan is re-estimated.

Tests written first: API tests: one session per member and branch, blind close, per-currency differences, approval and threshold, expected balance; a member cannot read another's expected; isolation cases; audit rows.
Estimated hand-written lines: ~3,800 (budget ~4,000; re-estimated at A-06-01 checkpoint 3).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
