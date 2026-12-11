# A-06-11b UI code 2b: installments, refund, void and the patient's balance

Status: Planned · Tier: T0 · Branch: `feat/A-06-11b-ui-plans-refunds-balance`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 13 (void), 18–20, 43–45 on screen · Requirements: BIL-20 to BIL-22

## Goal
Reception sets an installment plan, refunds within what was paid, voids an invoice (with its payments refunded or credited first) and takes a deposit with no invoice; the chart shows the patient's balance and movements.

## Plan
1. Contracts — contract check against the built API.
2. Database — none.
3. API — fixes found by the contract check only.
4. Web — the installment, refund and void dialogs; the balance card and «الحركات» in A-03's chart.
5. Flutter — none.
6. End-to-end — journeys: an installment plan and its down payment; a refund; a void with payments.

Split from the planned A-06-11 at A-06-01 checkpoint 3 (owner, 2026-12-11). The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: page tests per state of `A06Plan` and `A06Balance`; screenshots against the real backend; journeys.
Estimated hand-written lines: ~1,800 (budget ~4,000; set at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Drawings: `A06Plan` (13 states) and `A06Balance` (10 states), each with `…Tablet`.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «التقسيط والاسترداد والإلغاء» and «حساب المريض», online rows.
- Spec criteria on screen: 13 (void), 18–20, 43–45; improvements 11–15.
- Components: TenderRow for the refund lines (A-06-09).

## Stopped at
Planned 2026-12-11; waits for A-06-11a.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
